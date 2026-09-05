import dotenv from "dotenv";
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || "3001"),
  nodeEnv: process.env.NODE_ENV || "development",
  databaseUrl: process.env.DATABASE_URL!,
  redis: {
    host: process.env.REDIS_HOST || "localhost",
    port: parseInt(process.env.REDIS_PORT || "6379"),
  },
  elasticsearch: {
    url: process.env.ELASTICSEARCH_URL || "http://localhost:9200",
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID!,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    callbackUrl: process.env.GOOGLE_CALLBACK_URL!,
  },
  session: {
    secret: process.env.SESSION_SECRET || "dev-secret",
  },
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:3000",
  slack: {
    clientId: process.env.SLACK_CLIENT_ID,
    clientSecret: process.env.SLACK_CLIENT_SECRET,
    signingSecret: process.env.SLACK_SIGNING_SECRET,
    redirectUri: process.env.SLACK_REDIRECT_URI,
  },
  rateLimiting: {
    maxPerHour: parseInt(process.env.MAX_EMAILS_PER_HOUR || "200"),
    maxPerHourPerSender: parseInt(
      process.env.MAX_EMAILS_PER_HOUR_PER_SENDER || "50"
    ),
  },
  delayBetweenEmails: parseInt(
    process.env.MIN_DELAY_BETWEEN_EMAILS || "2000"
  ),
  workerConcurrency: parseInt(process.env.WORKER_CONCURRENCY || "5"),
};
