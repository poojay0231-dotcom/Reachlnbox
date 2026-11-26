export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
}

export interface EmailJob {
  id: string;
  batchId: string;
  userId: string;
  recipientEmail: string;
  senderEmail: string;
  senderName?: string;
  subject: string;
  body: string;
  status: "scheduled" | "queued" | "sending" | "sent" | "failed" | "rate_limited";
  scheduledTime: string;
  sentTime?: string;
  errorMessage?: string;
  createdAt: string;
  batch?: {
    id: string;
    subject: string;
  };
}

export interface EmailBatch {
  id: string;
  userId: string;
  subject: string;
  body: string;
  startTime: string;
  delayMs: number;
  hourlyLimit: number;
  totalEmails: number;
  sentCount: number;
  failedCount: number;
  status: "pending" | "processing" | "completed" | "paused" | "cancelled";
  createdAt: string;
  _count?: { emailJobs: number };
}

export interface QueueStats {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
}

export interface ScheduleEmailRequest {
  subject: string;
  body: string;
  recipients: string[];
  startTime: string;
  delayMs?: number;
  hourlyLimit?: number;
  senderEmail?: string;
  senderName?: string;
}

export interface ScheduleEmailResponse {
  success: boolean;
  batch: {
    id: string;
    totalEmails: number;
    startTime: string;
  };
  scheduledCount: number;
}

export interface PaginatedResponse<T> {
  emails: T[];
  total: number;
  page: number;
  limit: number;
}

export interface SearchResults {
  total: number;
  hits: (EmailJob & { _score?: number; _highlights?: any })[];
}
