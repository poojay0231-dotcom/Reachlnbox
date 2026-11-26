import { Router, Request, Response } from "express";
import multer from "multer";
import { parse } from "csv-parse";
import { z } from "zod";
import prisma from "../config/database";
import { scheduleEmailJob, cancelEmailJob, getQueueStats } from "../queue/emailQueue";
import { searchEmails } from "../services/searchService";
import { isAuthenticated } from "../middleware/auth";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

const scheduleSchema = z.object({
  subject: z.string().min(1).max(200),
  body: z.string().min(1),
  recipients: z.array(z.string().email()).min(1).max(500),
  startTime: z.string().datetime(),
  delayMs: z.number().min(500).max(30000).default(2000),
  hourlyLimit: z.number().min(1).max(500).default(50),
  senderEmail: z.string().email().default("scheduler@ethereal.email"),
  senderName: z.string().optional(),
});

router.post("/schedule", isAuthenticated, async (req: Request, res: Response) => {
  try {
    const user = req.user as any;
    const body = scheduleSchema.parse(req.body);

    const batch = await prisma.emailBatch.create({
      data: {
        userId: user.id,
        subject: body.subject,
        body: body.body,
        startTime: new Date(body.startTime),
        delayMs: body.delayMs,
        hourlyLimit: body.hourlyLimit,
        totalEmails: body.recipients.length,
        status: "processing",
      },
    });

    const hourWindowMs = 3600000;
    const senderCounts: Record<string, number> = {};

    const scheduledJobs = await Promise.all(
      body.recipients.map(async (recipient, index) => {
        const senderCount = senderCounts[body.senderEmail] || 0;
        senderCounts[body.senderEmail] = senderCount + 1;

        const baseDelay = index * body.delayMs;
        const senderSlot = Math.floor(senderCount / body.hourlyLimit) * hourWindowMs;
        const scheduledTime = new Date(
          new Date(body.startTime).getTime() + baseDelay + senderSlot
        );

        const emailJob = await prisma.emailJob.create({
          data: {
            batchId: batch.id,
            userId: user.id,
            recipientEmail: recipient,
            senderEmail: body.senderEmail,
            senderName: body.senderName,
            subject: body.subject,
            body: body.body,
            scheduledTime,
            status: "scheduled",
          },
        });

        const bullmqJobId = await scheduleEmailJob(
          emailJob.id,
          recipient,
          body.subject,
          body.body,
          body.senderName,
          body.senderEmail,
          scheduledTime,
          batch.id,
          user.id
        );

        await prisma.emailJob.update({
          where: { id: emailJob.id },
          data: { bullmqJobId },
        });

        return { emailJobId: emailJob.id, scheduledTime, bullmqJobId };
      })
    );

    res.json({
      success: true,
      batch: {
        id: batch.id,
        totalEmails: batch.totalEmails,
        startTime: batch.startTime,
      },
      scheduledCount: scheduledJobs.length,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: "Validation error", details: error.errors });
      return;
    }
    console.error("Schedule error:", error);
    res.status(500).json({ error: "Failed to schedule emails" });
  }
});

router.post("/upload-csv", isAuthenticated, upload.single("file"), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "No file uploaded" });
      return;
    }

    const content = req.file.buffer.toString("utf-8");
    const records: string[] = [];

    const parser = parse(content, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    for await (const record of parser) {
      const email = record.email || record.Email || record.EMAIL || record[0];
      if (email && typeof email === "string" && email.includes("@")) {
        records.push(email.trim());
      }
    }

    res.json({
      success: true,
      emails: records,
      count: records.length,
    });
  } catch (error) {
    console.error("CSV parse error:", error);
    res.status(500).json({ error: "Failed to parse CSV" });
  }
});

router.get("/scheduled", isAuthenticated, async (req: Request, res: Response) => {
  try {
    const user = req.user as any;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const skip = (page - 1) * limit;

    const [emails, total] = await Promise.all([
      prisma.emailJob.findMany({
        where: {
          userId: user.id,
          status: { in: ["scheduled", "queued", "rate_limited"] },
        },
        orderBy: { scheduledTime: "asc" },
        skip,
        take: limit,
        include: { batch: { select: { id: true, subject: true } } },
      }),
      prisma.emailJob.count({
        where: {
          userId: user.id,
          status: { in: ["scheduled", "queued", "rate_limited"] },
        },
      }),
    ]);

    res.json({ emails, total, page, limit });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch scheduled emails" });
  }
});

router.get("/sent", isAuthenticated, async (req: Request, res: Response) => {
  try {
    const user = req.user as any;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const skip = (page - 1) * limit;

    const [emails, total] = await Promise.all([
      prisma.emailJob.findMany({
        where: {
          userId: user.id,
          status: { in: ["sent", "failed"] },
        },
        orderBy: { sentTime: "desc" },
        skip,
        take: limit,
        include: { batch: { select: { id: true, subject: true } } },
      }),
      prisma.emailJob.count({
        where: {
          userId: user.id,
          status: { in: ["sent", "failed"] },
        },
      }),
    ]);

    res.json({ emails, total, page, limit });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch sent emails" });
  }
});

router.get("/search", isAuthenticated, async (req: Request, res: Response) => {
  try {
    const user = req.user as any;
    const {
      q,
      status,
      recipientEmail,
      senderEmail,
      batchId,
      from = "0",
      size = "50",
    } = req.query;

    const results = await searchEmails({
      query: q as string,
      status: status as string,
      recipientEmail: recipientEmail as string,
      senderEmail: senderEmail as string,
      batchId: batchId as string,
      userId: user.id,
      from: parseInt(from as string),
      size: parseInt(size as string),
    });

    res.json(results);
  } catch (error) {
    res.status(500).json({ error: "Search failed" });
  }
});

router.get("/stats", isAuthenticated, async (_req: Request, res: Response) => {
  try {
    const queueStats = await getQueueStats();
    res.json(queueStats);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch stats" });
  }
});

router.delete("/batch/:id", isAuthenticated, async (req: Request, res: Response) => {
  try {
    const user = req.user as any;
    const { id } = req.params;

    const batch = await prisma.emailBatch.findFirst({
      where: { id, userId: user.id },
      include: { emailJobs: { where: { status: { in: ["scheduled", "queued", "rate_limited"] } } } },
    });

    if (!batch) {
      res.status(404).json({ error: "Batch not found" });
      return;
    }

    for (const job of batch.emailJobs) {
      if (job.bullmqJobId) {
        await cancelEmailJob(job.bullmqJobId);
      }
    }

    await prisma.emailJob.updateMany({
      where: { batchId: id, status: { in: ["scheduled", "queued", "rate_limited"] } },
      data: { status: "failed", errorMessage: "Cancelled by user" },
    });

    await prisma.emailBatch.update({
      where: { id },
      data: { status: "cancelled" },
    });

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Failed to cancel batch" });
  }
});

router.get("/batches", isAuthenticated, async (req: Request, res: Response) => {
  try {
    const user = req.user as any;
    const batches = await prisma.emailBatch.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { emailJobs: true } },
      },
    });
    res.json(batches);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch batches" });
  }
});

export default router;
