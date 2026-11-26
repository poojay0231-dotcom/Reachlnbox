import { Job } from "bullmq";
import prisma from "../config/database";
import { sendEmail } from "../config/smtp";
import esClient from "../config/elasticsearch";
import { config } from "../config";
import { sendSlackRateLimitNotification } from "../services/slackService";
import redisConnection from "../config/redis";

interface EmailJobData {
  emailJobId: string;
  recipientEmail: string;
  subject: string;
  body: string;
  senderName?: string;
  senderEmail: string;
  batchId: string;
  userId: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getNextHourWindowStart(): Date {
  const now = new Date();
  const next = new Date(now);
  next.setHours(next.getHours() + 1, 0, 0, 0);
  return next;
}

export async function processEmailJob(job: Job<EmailJobData>): Promise<any> {
  const { emailJobId, recipientEmail, subject, body, batchId, userId } = job.data;

  const emailJob = await prisma.emailJob.findUnique({
    where: { id: emailJobId },
    include: { batch: true },
  });

  if (!emailJob) {
    throw new Error(`EmailJob ${emailJobId} not found`);
  }

  if (emailJob.status === "sent") {
    return { skipped: true, reason: "already sent" };
  }

  const hourWindow = new Date();
  hourWindow.setMinutes(0, 0, 0);

  const senderEmail = emailJob.senderEmail;
  const rateLimitKey = `rate_limit:${senderEmail}:${hourWindow.getTime()}`;
  const currentCount = await redisConnection.incr(rateLimitKey);
  await redisConnection.expire(rateLimitKey, 7200);

  if (currentCount > config.rateLimiting.maxPerHourPerSender) {
    await redisConnection.decr(rateLimitKey);

    const nextHourStart = getNextHourWindowStart();
    const delayMs = nextHourStart.getTime() - Date.now();

    await prisma.emailJob.update({
      where: { id: emailJobId },
      data: { status: "rate_limited" },
    });

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user?.slackAccessToken) {
      await sendSlackRateLimitNotification(
        user.slackAccessToken,
        senderEmail,
        config.rateLimiting.maxPerHourPerSender
      );
    }

    await sleep(Math.max(delayMs, 1000));

    const recheckKey = `rate_limit:${senderEmail}:${new Date().setMinutes(0, 0, 0)}`;
    const recheckCount = await redisConnection.incr(recheckKey);
    await redisConnection.expire(recheckKey, 7200);

    if (recheckCount > config.rateLimiting.maxPerHourPerSender) {
      await redisConnection.decr(recheckKey);
      throw new Error(`Rate limit still exceeded for ${senderEmail} after waiting. Will retry.`);
    }
  }

  await prisma.emailJob.update({
    where: { id: emailJobId },
    data: { status: "sending" },
  });

  try {
    const result = await sendEmail(
      recipientEmail,
      subject,
      body,
      emailJob.senderName || undefined,
      emailJob.senderEmail
    );

    const sentTime = new Date();

    await prisma.emailJob.update({
      where: { id: emailJobId },
      data: {
        status: "sent",
        sentTime,
      },
    });

    await prisma.emailBatch.update({
      where: { id: batchId },
      data: {
        sentCount: { increment: 1 },
      },
    });

    const batch = await prisma.emailBatch.findUnique({
      where: { id: batchId },
      include: { emailJobs: { select: { status: true } } },
    });
    if (batch) {
      const allProcessed = batch.emailJobs.every((j) =>
        ["sent", "failed"].includes(j.status)
      );
      if (allProcessed) {
        await prisma.emailBatch.update({
          where: { id: batchId },
          data: { status: "completed" },
        });
      }
    }

    try {
      await esClient.index({
        index: "emails",
        id: emailJobId,
        document: {
          id: emailJobId,
          jobId: job.id,
          recipientEmail,
          subject,
          body,
          senderEmail,
          status: "sent",
          scheduledTime: emailJob.scheduledTime,
          sentTime,
          createdAt: emailJob.createdAt,
          batchId,
          userId,
        },
      });
    } catch (esError) {
      console.warn("Elasticsearch indexing failed:", (esError as Error).message);
    }

    await sleep(config.delayBetweenEmails);

    return {
      success: true,
      messageId: result.messageId,
      previewUrl: result.previewUrl,
    };
  } catch (error) {
    const errorMessage = (error as Error).message;

    await prisma.emailJob.update({
      where: { id: emailJobId },
      data: {
        status: "failed",
        errorMessage,
        retryCount: emailJob.retryCount + 1,
      },
    });

    await prisma.emailBatch.update({
      where: { id: batchId },
      data: {
        failedCount: { increment: 1 },
      },
    });

    try {
      await esClient.index({
        index: "emails",
        id: emailJobId,
        document: {
          id: emailJobId,
          jobId: job.id,
          recipientEmail,
          subject,
          body,
          senderEmail,
          status: "failed",
          scheduledTime: emailJob.scheduledTime,
          createdAt: emailJob.createdAt,
          batchId,
          userId,
        },
      });
    } catch (esError) {
      console.warn("Elasticsearch indexing failed:", (esError as Error).message);
    }

    throw error;
  }
}
