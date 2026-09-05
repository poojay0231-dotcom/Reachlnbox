"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { QueueStats } from "@/types";

interface StatsBarProps {
  refreshKey: number;
}

export default function StatsBar({ refreshKey }: StatsBarProps) {
  const [stats, setStats] = useState<QueueStats | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const data = await api.emails.getStats();
        setStats(data);
      } catch {
        // Stats unavailable
      }
    };
    fetchStats();
    const interval = setInterval(fetchStats, 5000);
    return () => clearInterval(interval);
  }, [refreshKey]);

  if (!stats) return null;

  const items = [
    { label: "Active", value: stats.active, color: "text-blue-600", bg: "bg-blue-50" },
    { label: "Waiting", value: stats.waiting, color: "text-yellow-600", bg: "bg-yellow-50" },
    { label: "Delayed", value: stats.delayed, color: "text-purple-600", bg: "bg-purple-50" },
    { label: "Completed", value: stats.completed, color: "text-green-600", bg: "bg-green-50" },
    { label: "Failed", value: stats.failed, color: "text-red-600", bg: "bg-red-50" },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
      {items.map((item) => (
        <div key={item.label} className={`${item.bg} rounded-xl p-4`}>
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
            {item.label}
          </p>
          <p className={`text-2xl font-bold ${item.color} mt-1`}>{item.value}</p>
        </div>
      ))}
    </div>
  );
}
