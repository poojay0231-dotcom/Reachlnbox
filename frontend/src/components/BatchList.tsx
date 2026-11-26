"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import type { EmailBatch } from "@/types";

const statusColors: Record<string, string> = {
  pending: "bg-gray-100 text-gray-800",
  processing: "bg-blue-100 text-blue-800",
  completed: "bg-green-100 text-green-800",
  paused: "bg-yellow-100 text-yellow-800",
  cancelled: "bg-red-100 text-red-800",
};

interface BatchListProps {
  refreshKey: number;
}

export default function BatchList({ refreshKey }: BatchListProps) {
  const [batches, setBatches] = useState<EmailBatch[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchBatches = async () => {
    try {
      const data = await api.emails.getBatches();
      setBatches(data);
    } catch {
      toast.error("Failed to load batches");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBatches();
  }, [refreshKey]);

  const handleCancel = async (id: string) => {
    if (!confirm("Cancel all pending emails in this batch?")) return;
    try {
      await api.emails.cancelBatch(id);
      toast.success("Batch cancelled");
      fetchBatches();
    } catch {
      toast.error("Failed to cancel batch");
    }
  };

  if (loading) {
    return (
      <div className="card">
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-600"></div>
          <span className="ml-3 text-sm text-gray-500">Loading batches...</span>
        </div>
      </div>
    );
  }

  if (batches.length === 0) {
    return (
      <div className="card">
        <div className="text-center py-8">
          <p className="text-sm text-gray-500">No email batches yet.</p>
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
              <th className="table-header px-6 py-3">Subject</th>
              <th className="table-header px-6 py-3">Total</th>
              <th className="table-header px-6 py-3">Sent</th>
              <th className="table-header px-6 py-3">Failed</th>
              <th className="table-header px-6 py-3">Status</th>
              <th className="table-header px-6 py-3">Created</th>
              <th className="table-header px-6 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {batches.map((batch) => (
              <tr key={batch.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-6 py-4">
                  <div className="text-sm font-medium text-gray-900 truncate max-w-xs">
                    {batch.subject}
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-gray-600">{batch.totalEmails}</td>
                <td className="px-6 py-4 text-sm text-green-600 font-medium">{batch.sentCount}</td>
                <td className="px-6 py-4 text-sm text-red-600 font-medium">{batch.failedCount}</td>
                <td className="px-6 py-4">
                  <span
                    className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      statusColors[batch.status] || "bg-gray-100 text-gray-800"
                    }`}
                  >
                    {batch.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-sm text-gray-500">
                  {new Date(batch.createdAt).toLocaleString()}
                </td>
                <td className="px-6 py-4">
                  {batch.status === "processing" && (
                    <button
                      onClick={() => handleCancel(batch.id)}
                      className="text-red-600 hover:text-red-800 text-sm font-medium"
                    >
                      Cancel
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
