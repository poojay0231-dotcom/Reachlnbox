import type {
  User,
  EmailJob,
  EmailBatch,
  QueueStats,
  ScheduleEmailRequest,
  ScheduleEmailResponse,
  PaginatedResponse,
  SearchResults,
} from "@/types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ??
  (process.env.NODE_ENV === "development" ? "http://localhost:3001" : "");

async function fetchApi<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    ...options,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: "Request failed" }));
    throw new Error(error.error || `HTTP ${res.status}`);
  }

  return res.json();
}

export const api = {
  auth: {
    getMe: () => fetchApi<User>("/auth/me"),
    logout: () =>
      fetchApi<{ success: boolean }>("/auth/logout", { method: "POST" }),
  },

  emails: {
    schedule: (data: ScheduleEmailRequest) =>
      fetchApi<ScheduleEmailResponse>("/api/emails/schedule", {
        method: "POST",
        body: JSON.stringify(data),
      }),

    uploadCsv: async (file: File): Promise<{ emails: string[]; count: number }> => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`${API_BASE}/api/emails/upload-csv`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      if (!res.ok) throw new Error("Upload failed");
      return res.json();
    },

    getScheduled: (page = 1, limit = 50) =>
      fetchApi<PaginatedResponse<EmailJob>>(
        `/api/emails/scheduled?page=${page}&limit=${limit}`
      ),

    getSent: (page = 1, limit = 50) =>
      fetchApi<PaginatedResponse<EmailJob>>(
        `/api/emails/sent?page=${page}&limit=${limit}`
      ),

    search: (params: Record<string, string>) => {
      const query = new URLSearchParams(params).toString();
      return fetchApi<SearchResults>(`/api/emails/search?${query}`);
    },

    getStats: () => fetchApi<QueueStats>("/api/emails/stats"),

    getBatches: () => fetchApi<EmailBatch[]>("/api/emails/batches"),

    cancelBatch: (id: string) =>
      fetchApi<{ success: boolean }>(`/api/emails/batch/${id}`, {
        method: "DELETE",
      }),
  },

  slack: {
    connect: () => fetchApi<{ url: string }>("/api/slack/connect"),
    getStatus: () =>
      fetchApi<{ connected: boolean; teamId?: string }>("/api/slack/status"),
    disconnect: () =>
      fetchApi<{ success: boolean }>("/api/slack/disconnect", {
        method: "POST",
      }),
  },
};
