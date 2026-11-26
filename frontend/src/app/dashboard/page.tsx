"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import type { User, EmailJob } from "@/types";
import Header from "@/components/Header";
import EmailTable from "@/components/EmailTable";
import ComposeModal from "@/components/ComposeModal";
import StatsBar from "@/components/StatsBar";
import SlackPanel from "@/components/SlackPanel";
import SearchBar from "@/components/SearchBar";
import BatchList from "@/components/BatchList";

type Tab = "scheduled" | "sent" | "batches";

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("scheduled");
  const [showCompose, setShowCompose] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [searchResults, setSearchResults] = useState<EmailJob[] | null>(null);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const me = await api.auth.getMe();
        setUser(me);
      } catch {
        router.push("/login");
      }
    };
    checkAuth();
  }, [router]);

  const handleLogout = async () => {
    try {
      await api.auth.logout();
      router.push("/login");
    } catch {
      router.push("/login");
    }
  };

  const handleEmailScheduled = () => {
    setShowCompose(false);
    setRefreshKey((k) => k + 1);
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header user={user} onLogout={handleLogout} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <StatsBar refreshKey={refreshKey} />

        <div className="mt-4">
          <SlackPanel />
        </div>

        <div className="mt-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
              <button
                onClick={() => { setActiveTab("scheduled"); setSearchResults(null); }}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === "scheduled"
                    ? "bg-white text-gray-900 shadow-sm"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                Scheduled Emails
              </button>
              <button
                onClick={() => { setActiveTab("sent"); setSearchResults(null); }}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === "sent"
                    ? "bg-white text-gray-900 shadow-sm"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                Sent Emails
              </button>
              <button
                onClick={() => { setActiveTab("batches"); setSearchResults(null); }}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === "batches"
                    ? "bg-white text-gray-900 shadow-sm"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                Batches
              </button>
            </div>

            <button
              onClick={() => setShowCompose(true)}
              className="btn-primary flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Compose New Email
            </button>
          </div>

          {(activeTab === "scheduled" || activeTab === "sent") && (
            <div className="mb-4">
              <SearchBar
                status={activeTab}
                onResults={setSearchResults}
                onClear={() => setSearchResults(null)}
              />
            </div>
          )}

          {searchResults !== null ? (
            <div className="card p-0 overflow-hidden">
              <div className="px-6 py-3 bg-gray-50 border-b border-gray-200">
                <p className="text-sm text-gray-600">
                  Search results: {searchResults.length} email{searchResults.length !== 1 ? "s" : ""} found
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead>
                    <tr>
                      <th className="table-header px-6 py-3">Recipient</th>
                      <th className="table-header px-6 py-3">Subject</th>
                      <th className="table-header px-6 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {searchResults.map((email) => (
                      <tr key={email.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 text-sm font-medium text-gray-900">
                          {email.recipientEmail}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600 truncate max-w-xs">
                          {email.subject}
                        </td>
                        <td className="px-6 py-4">
                          <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            {email.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : activeTab === "batches" ? (
            <BatchList refreshKey={refreshKey} />
          ) : (
            <EmailTable
              key={`${activeTab}-${refreshKey}`}
              type={activeTab}
            />
          )}
        </div>
      </main>

      {showCompose && (
        <ComposeModal
          onClose={() => setShowCompose(false)}
          onScheduled={handleEmailScheduled}
        />
      )}
    </div>
  );
}
