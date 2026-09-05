"use client";

import { useState, useRef } from "react";
import { api } from "@/lib/api";
import toast from "react-hot-toast";

interface ComposeModalProps {
  onClose: () => void;
  onScheduled: () => void;
}

export default function ComposeModal({ onClose, onScheduled }: ComposeModalProps) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [startTime, setStartTime] = useState("");
  const [delayMs, setDelayMs] = useState(2000);
  const [hourlyLimit, setHourlyLimit] = useState(50);
  const [senderEmail, setSenderEmail] = useState("scheduler@ethereal.email");
  const [recipients, setRecipients] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const result = await api.emails.uploadCsv(file);
      setRecipients(result.emails);
      toast.success(`Found ${result.count} email addresses`);
    } catch (error) {
      toast.error("Failed to parse CSV file");
    } finally {
      setUploading(false);
    }
  };

  const handleSchedule = async () => {
    if (!subject || !body || !startTime || recipients.length === 0) {
      toast.error("Please fill all required fields and upload recipients");
      return;
    }

    setScheduling(true);
    try {
      await api.emails.schedule({
        subject,
        body,
        recipients,
        startTime: new Date(startTime).toISOString(),
        delayMs,
        hourlyLimit,
        senderEmail,
      });
      toast.success(`Scheduled ${recipients.length} emails successfully!`);
      onScheduled();
    } catch (error: any) {
      toast.error(error.message || "Failed to schedule emails");
    } finally {
      setScheduling(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
          <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 rounded-t-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-900">
                Compose New Email
              </h2>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 p-1"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Subject <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="input-field"
                placeholder="Enter email subject"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Body <span className="text-red-500">*</span>
              </label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="input-field h-32 resize-none"
                placeholder="Write your email body here..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Recipients CSV <span className="text-red-500">*</span>
              </label>
              <div
                className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:border-primary-400 transition-colors cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                {uploading ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary-600"></div>
                    <span className="text-sm text-gray-500">Parsing file...</span>
                  </div>
                ) : recipients.length > 0 ? (
                  <div>
                    <p className="text-sm font-medium text-green-600">
                      {recipients.length} emails loaded
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      Click to re-upload
                    </p>
                  </div>
                ) : (
                  <div>
                    <svg
                      className="mx-auto h-8 w-8 text-gray-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5"
                      />
                    </svg>
                    <p className="mt-1 text-sm text-gray-500">
                      Upload CSV with &quot;email&quot; column
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Start Time <span className="text-red-500">*</span>
                </label>
                <input
                  type="datetime-local"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="input-field"
                  min={new Date().toISOString().slice(0, 16)}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Sender Email
                </label>
                <input
                  type="email"
                  value={senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                  className="input-field"
                  placeholder="sender@example.com"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Delay Between Emails (ms)
                </label>
                <input
                  type="number"
                  value={delayMs}
                  onChange={(e) => setDelayMs(parseInt(e.target.value) || 2000)}
                  className="input-field"
                  min={500}
                  max={30000}
                  step={500}
                />
                <p className="text-xs text-gray-400 mt-1">
                  Min 500ms, recommended 2000ms+
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Hourly Limit
                </label>
                <input
                  type="number"
                  value={hourlyLimit}
                  onChange={(e) =>
                    setHourlyLimit(parseInt(e.target.value) || 50)
                  }
                  className="input-field"
                  min={1}
                  max={500}
                />
                <p className="text-xs text-gray-400 mt-1">
                  Max emails per hour per sender
                </p>
              </div>
            </div>
          </div>

          <div className="sticky bottom-0 bg-white border-t border-gray-200 px-6 py-4 rounded-b-2xl">
            <div className="flex items-center justify-end gap-3">
              <button onClick={onClose} className="btn-secondary">
                Cancel
              </button>
              <button
                onClick={handleSchedule}
                disabled={
                  scheduling ||
                  !subject ||
                  !body ||
                  !startTime ||
                  recipients.length === 0
                }
                className="btn-primary flex items-center gap-2"
              >
                {scheduling ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Scheduling...
                  </>
                ) : (
                  <>
                    Schedule {recipients.length > 0 && `(${recipients.length})`}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
