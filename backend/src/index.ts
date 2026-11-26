import express from "express";
import cors from "cors";
import passport from "passport";
import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";

import { config } from "./config";
import prisma from "./config/database";
import { ensureEmailIndex } from "./config/elasticsearch";
import { createEmailWorker, emailQueue } from "./queue/emailQueue";
import authRoutes, { sessionMiddleware, setupPassport } from "./routes/auth";
import emailRoutes from "./routes/emails";
import slackRoutes from "./routes/slack";
import { isAuthenticated } from "./middleware/auth";

const app = express();
app.set("trust proxy", 1);

// Middleware
app.use(cors({
  origin: config.frontendUrl,
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session & Passport
app.use(sessionMiddleware());
app.use(passport.initialize());
app.use(passport.session());
setupPassport();

// BullMQ Board
const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath("/admin/queues");

createBullBoard({
  queues: [new BullMQAdapter(emailQueue)],
  serverAdapter,
});

app.use("/admin/queues", isAuthenticated, serverAdapter.getRouter());

// Routes
app.use("/auth", authRoutes);
app.use("/api/emails", emailRoutes);
app.use("/api/slack", slackRoutes);

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});

async function start() {
  try {
    await prisma.$connect();
    console.log("Database connected");

    await ensureEmailIndex();
    console.log("Elasticsearch ready");

    const emailWorker = process.env.RUN_EMAIL_WORKER === "true"
      ? createEmailWorker()
      : undefined;
    const server = app.listen(config.port, () => {
      console.log(`Server running on port ${config.port}`);
      console.log(`BullMQ Dashboard: http://localhost:${config.port}/admin/queues`);
      if (emailWorker) {
        console.log("Email worker running in the API service");
      }
    });

    if (emailWorker) {
      const shutdown = async (signal: string) => {
        console.log(`${signal} received, shutting down API and worker...`);
        try {
          await new Promise<void>((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
          });
          await emailWorker.close();
          await prisma.$disconnect();
          process.exit(0);
        } catch (error) {
          console.error("Failed to shut down API and worker:", error);
          process.exit(1);
        }
      };

      process.once("SIGTERM", () => { void shutdown("SIGTERM"); });
      process.once("SIGINT", () => { void shutdown("SIGINT"); });
    }
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

start();

export default app;
