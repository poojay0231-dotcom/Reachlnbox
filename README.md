# ReachInbox Email Scheduler

A local demo implementation of a production-style email scheduling app built for the ReachInbox assignment. The project combines a Next.js frontend, an Express + TypeScript backend, Prisma persistence (SQLite locally; PostgreSQL on Render), BullMQ + Redis scheduling, and Ethereal Email test SMTP.

## 1. Architecture Overview

```text
┌────────────────────┐      ┌────────────────────┐      ┌────────────────────┐
│ Frontend           │ ───▶ │ Backend API        │ ───▶ │ BullMQ Queue       │
│ Next.js + Tailwind │      │ Express + TS       │      │ Redis-backed jobs   │
└────────────────────┘      └─────────┬──────────┘      └─────────┬──────────┘
                                          │                             │
                                          ▼                             ▼
                                  ┌────────────────────┐     ┌────────────────────┐
                                  │ SQLite / PostgreSQL │     │ Worker Processor    │
                                  │ Prisma ORM         │     │ sends queued mails  │
                                  └────────────────────┘     └─────────┬──────────┘
                                                                        │
                                                                        ▼
                                                            ┌────────────────────┐
                                                            │ Ethereal SMTP      │
                                                            │ Nodemailer preview │
                                                            └────────────────────┘
```

### How scheduling works

1. The frontend submits a batch of recipients, subject, body, start time, delay, and hourly limit.
2. The backend validates the request and creates one `EmailJob` record per recipient in the database.
3. Each recipient job is also queued in BullMQ with a delay calculated from the schedule and rate-limit rules.
4. The BullMQ worker consumes queued jobs and sends them via Ethereal SMTP.
5. The worker updates the job and batch status in the database after each send.

### How persistence on restart is handled

- The database stores the canonical state of jobs and batches.
- Redis stores BullMQ job metadata and delayed jobs.
- On worker restart, BullMQ resumes pending jobs from Redis.
- The worker re-checks the job status in the database before sending to avoid duplicate sends.
- Already-sent jobs are skipped, which preserves idempotency.

### How rate limiting & concurrency are implemented

- BullMQ enforces a global hourly limit using its rate limiter.
- Redis counters enforce per-sender hourly limits.
- `WORKER_CONCURRENCY` controls how many jobs the worker processes in parallel.
- `MIN_DELAY_BETWEEN_EMAILS` adds a small pause between successful sends to mimic provider throttling.
- If a sender exceeds the allowed limit, jobs are deferred and retried using BullMQ backoff behavior.

## 2. How to Run the Project

### Prerequisites

- Node.js 18+
- npm
- Redis 5+ (recommended: Redis 7/8)
- PostgreSQL (optional for local development; Render uses it)
- Optional: Docker Desktop if you want local infrastructure containers

### 1) Start infrastructure

If you have Docker installed:

```bash
docker-compose up -d
```

This starts:
- Redis on `6379`
- PostgreSQL on `5432`
- Elasticsearch on `9200`

For this project, the worker should be pointed at Redis on `6380` in local demo mode, because the older Redis instance on `6379` is incompatible with BullMQ.

### 2) Backend setup

```bash
cd backend
npm install
npx prisma generate
npx prisma db push
npm run dev
```

In a second terminal:

```bash
cd backend
$env:REDIS_HOST="127.0.0.1"
$env:REDIS_PORT="6380"
npm run worker
```

The backend runs on:
- `http://localhost:3001`
- BullMQ dashboard: `http://localhost:3001/admin/queues`

### 3) Frontend setup

```bash
cd frontend
npm install
npm run dev
```

The frontend runs on:
- `http://localhost:3000`

### 4) Local demo login

This app includes a local demo login flow for development because Google OAuth is not configured by default.

- Open `http://localhost:3000/login`
- Click `Continue as Local Demo User`

---

## 3. Environment Variables

### Backend: `backend/.env`

Example values:

```env
PORT=3001
NODE_ENV=development
DATABASE_URL="file:./dev.db"
REDIS_HOST=127.0.0.1
REDIS_PORT=6380
ELASTICSEARCH_URL=http://localhost:9200
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:3001/auth/google/callback
SESSION_SECRET=super_secret_session_key_change_in_prod
FRONTEND_URL=http://localhost:3000
MAX_EMAILS_PER_HOUR=200
MAX_EMAILS_PER_HOUR_PER_SENDER=50
MIN_DELAY_BETWEEN_EMAILS=2000
WORKER_CONCURRENCY=5
```

### Frontend: `frontend/.env.local`

```env
NEXT_PUBLIC_API_URL=http://localhost:3001
```

---

## 4. Ethereal Email Setup

Ethereal Email is used for fake SMTP testing in local development.

### How to set it up

1. Visit https://ethereal.email/
2. Create a temporary inbox
3. Copy the generated SMTP username and password
4. In your backend app, use those credentials as the SMTP transport settings if needed by your mail config
5. When emails are sent, Ethereal generates preview links so you can view emails instead of sending real mail

### Important note

The project’s current local demo flow already verifies email sending through the Ethereal account and logs preview URLs in the console.

---

## 5. Features Implemented

### Backend features

| Feature | Status | Details |
|---------|--------|---------|
| Express + TypeScript API | ✅ | REST API and middleware for app flow |
| Email scheduling | ✅ | Queues delayed jobs for each recipient |
| Prisma persistence | ✅ | SQLite locally; PostgreSQL on Render |
| BullMQ worker processing | ✅ | Sends queued emails asynchronously |
| Redis-backed rate limiting | ✅ | Global and per-sender throttling |
| Worker concurrency | ✅ | Parallel job processing via config |
| Idempotent processing | ✅ | Prevents resend of already sent jobs |
| CSV recipient upload | ✅ | Parses recipient lists into job records |
| Elasticsearch search | ✅ | Search and filter scheduled/sent records |
| BullMQ dashboard | ✅ | Visual queue monitoring at `/admin/queues` |
| Local demo auth | ✅ | Works without Google OAuth for demo use |

### Frontend features

| Feature | Status | Details |
|---------|--------|---------|
| Login screen | ✅ | Google login + local demo login |
| Dashboard | ✅ | Overview of scheduled and sent activity |
| Compose modal | ✅ | Create new batch email flows |
| Scheduled jobs table | ✅ | Display queue and schedule state |
| Sent jobs table | ✅ | Display delivery results |
| Stats cards | ✅ | Show counts and queue metrics |
| Loading + empty states | ✅ | Better UX for demo and runtime states |
| Responsive UI | ✅ | Tailwind-based layout |

---

## 6. Run Checklist

Use this sequence when starting the app locally:

```bash
cd backend
npm install
npx prisma generate
npx prisma db push
```

Then start backend:

```bash
cd backend
$env:REDIS_HOST="127.0.0.1"
$env:REDIS_PORT="6380"
npm run dev
```

Then worker:

```bash
cd backend
$env:REDIS_HOST="127.0.0.1"
$env:REDIS_PORT="6380"
npm run worker
```

Then frontend:

```bash
cd frontend
npm install
npm run dev
```

Open:
- `http://localhost:3000/login`
- `http://localhost:3001/admin/queues`

---

## 7. Notes

- The local demo login is the expected fallback when Google OAuth credentials are not configured.
- BullMQ requires Redis 5+; the old Redis 3.0.504 instance on port `6379` must not be used for this app.
- The working local configuration for this project is Redis on port `6380`.

## 8. Deploy a public demo on Render

The repository includes a Render Blueprint in `render.yaml`. Push the project to GitHub, create a new Blueprint from the repository in Render, and deploy the generated services. The free Blueprint provisions the frontend, API with the BullMQ worker in the same service, PostgreSQL, and Redis. Render uses `backend/prisma/schema.postgresql.prisma`; keep its models and fields synchronized with the default SQLite schema used by local development.

This configuration is for a demo, not reliable production scheduling. Render's free API service can sleep after 15 minutes without inbound traffic, so the co-located worker pauses while the API sleeps. Free Redis data is not durable across restarts, and the free PostgreSQL database expires after 30 days. See [Render's free-plan limits](https://render.com/docs/free) before deploying.

After deployment, open the frontend service URL and choose **Continue as Local Demo User**. Emails use Ethereal test SMTP by default and are not delivered to real recipients. Google OAuth, Slack, and Elasticsearch are optional; search falls back to PostgreSQL when Elasticsearch is unavailable.

The queue dashboard at `/admin/queues` requires a signed-in session. The API trusts Render's TLS proxy so secure demo-login cookies work.

## 9. GitHub Pages frontend preview

The `Deploy frontend to GitHub Pages` workflow publishes a static frontend preview at `https://poojay0231-dotcom.github.io/Reachlnbox/` when changes are pushed to `main`. GitHub Pages cannot run the Express API, PostgreSQL, Redis, or BullMQ worker, so login, scheduling, and other backend-dependent features are unavailable in this preview. Use the Render deployment above for a full-stack demo.
