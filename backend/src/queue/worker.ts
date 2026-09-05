import { createEmailWorker } from "./emailQueue";

async function startWorker() {
  console.log("Starting email worker...");
  const worker = createEmailWorker();
  console.log("Worker ready and processing jobs");

  process.on("SIGTERM", async () => {
    console.log("SIGTERM received, closing worker...");
    await worker.close();
    process.exit(0);
  });

  process.on("SIGINT", async () => {
    console.log("SIGINT received, closing worker...");
    await worker.close();
    process.exit(0);
  });
}

startWorker().catch((err) => {
  console.error("Worker failed to start:", err);
  process.exit(1);
});
