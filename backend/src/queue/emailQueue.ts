import { Queue, Worker, Job, JobsOptions } from "bullmq";
import redisConnection from "../config/redis";
import { config } from "../config";
import { processEmailJob } from "./emailProcessor";

export const EMAIL_QUEUE_NAME = "email-scheduler";

export const emailQueue = new Queue(EMAIL_QUEUE_NAME, {
  connection: redisConnection,
  defaultJobOptions: {
    removeOnComplete: { count: 500 },
    removeOnFail: { count: 200 },
  },
});

export function createEmailWorker() {
  const worker = new Worker(
    EMAIL_QUEUE_NAME,
    async (job: Job) => {
      return processEmailJob(job);
    },
    {
      connection: redisConnection.duplicate(),
      concurrency: config.workerConcurrency,
      limiter: {
        max: config.rateLimiting.maxPerHour,
        duration: 3600000,
      },
    }
  );

  worker.on("completed", (job) => {
    console.log(`Job ${job.id} completed for ${job.data.recipientEmail}`);
  });

  worker.on("failed", (job, err) => {
    console.error(`Job ${job?.id} failed:`, err.message);
  });

  return worker;
}

export async function scheduleEmailJob(
  emailJobId: string,
  recipientEmail: string,
  subject: string,
  body: string,
  senderName: string | undefined,
  senderEmail: string,
  scheduledTime: Date,
  batchId: string,
  userId: string
): Promise<string> {
  const delay = Math.max(0, scheduledTime.getTime() - Date.now());

  const options: JobsOptions = {
    delay,
    jobId: `email-${emailJobId}`,
    attempts: 5,
    backoff: {
      type: "exponential",
      delay: 60000,
    },
    removeOnComplete: { count: 500 },
    removeOnFail: { count: 200 },
  };

  const bullJob = await emailQueue.add(
    "send-email",
    {
      emailJobId,
      recipientEmail,
      subject,
      body,
      senderName,
      senderEmail,
      batchId,
      userId,
    },
    options
  );

  return bullJob.id!;
}

export async function cancelEmailJob(bullmqJobId: string): Promise<void> {
  try {
    const job = await emailQueue.getJob(bullmqJobId);
    if (job) {
      await job.remove();
    }
  } catch (error) {
    console.error("Error cancelling job:", error);
  }
}

export async function getQueueStats() {
  const [waiting, active, completed, failed, delayed] = await Promise.all([
    emailQueue.getWaitingCount(),
    emailQueue.getActiveCount(),
    emailQueue.getCompletedCount(),
    emailQueue.getFailedCount(),
    emailQueue.getDelayedCount(),
  ]);

  return { waiting, active, completed, failed, delayed };
}
