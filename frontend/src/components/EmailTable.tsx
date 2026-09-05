"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { EmailJob } from "@/types";
import toast from "react-hot-toast";

interface EmailTableProps {
  type: "scheduled" | "sent";
}

const statusColors: Record<string, string> = {
  scheduled: "bg-blue-100 text-blue-800",
  queued: "bg-yellow-100 text-yellow-800",
  sending: "bg-indigo-100 text-indigo-800",
  sent: "bg-green-100 text-green-800",
  failed: "bg-red-100 text-red-800",
  rate_limited: "bg-orange-100 text-orange-800",
};

export default function EmailTable({ type }: EmailTableProps) {
  const [emails, setEmails] = useState<EmailJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 20;

  useEffect(() => {
    const fetchEmails = async () => {
      setLoading(true);
      try {
        const data =
          type === "scheduled"
            ? await api.emails.getScheduled(page, limit)
            : await api.emails.getSent(page, limit);
        setEmails(data.emails);
        setTotal(data.total);
      } catch (error) {
        toast.error(`Failed to load ${type} emails`);
      } finally {
        setLoading(false);
      }
    };
    fetchEmails();
  }, [type, page]);

  const totalPages = Math.ceil(total / limit);

  if (loading) {
    return (
      <div className="card">
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
          <span className="ml-3 text-gray-500">Loading emails...</span>
        </div>
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className="card">
        <div className="text-center py-12">
          <svg
            className="mx-auto h-12 w-12 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75"
            />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">
            No {type} emails
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            {type === "scheduled"
              ? "Get started by scheduling your first email campaign."
              : "Sent emails will appear here."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="card p-0 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead>
            <tr>
              <th className="table-header px-6 py-3">Recipient</th>
              <th className="table-header px-6 py-3">Subject</th>
              <th className="table-header px-6 py-3">
                {type === "scheduled" ? "Scheduled Time" : "Sent Time"}
              </th>
              <th className="table-header px-6 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {emails.map((email) => (
              <tr key={email.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-6 py-4">
                  <div className="text-sm font-medium text-gray-900">
                    {email.recipientEmail}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="text-sm text-gray-600 truncate max-w-xs">
                    {email.subject}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="text-sm text-gray-500">
                    {type === "scheduled"
                      ? new Date(email.scheduledTime).toLocaleString()
                      : email.sentTime
                      ? new Date(email.sentTime).toLocaleString()
                      : "N/A"}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span
                    className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      statusColors[email.status] || "bg-gray-100 text-gray-800"
                    }`}
                  >
                    {email.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between px-6 py-3 border-t border-gray-200">
          <p className="text-sm text-gray-500">
            Showing {(page - 1) * limit + 1}-{Math.min(page * limit, total)} of{" "}
            {total}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="btn-secondary text-sm py-1 px-3"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="btn-secondary text-sm py-1 px-3"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
