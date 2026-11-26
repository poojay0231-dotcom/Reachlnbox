"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import toast from "react-hot-toast";
import type { EmailJob } from "@/types";

interface SearchBarProps {
  status: "scheduled" | "sent";
  onResults: (results: EmailJob[]) => void;
  onClear: () => void;
}

export default function SearchBar({ status, onResults, onClear }: SearchBarProps) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [hasResults, setHasResults] = useState(false);

  const handleSearch = async () => {
    if (!query.trim()) {
      toast.error("Enter a search query");
      return;
    }

    setSearching(true);
    try {
      const results = await api.emails.search({
        q: query.trim(),
        status: status === "scheduled" ? "scheduled" : "sent",
      });
      setHasResults(true);
      onResults(results.hits as EmailJob[]);
      if (results.total === 0) {
        toast("No results found", { icon: "🔍" });
      }
    } catch {
      toast.error("Search failed");
    } finally {
      setSearching(false);
    }
  };

  const handleClear = () => {
    setQuery("");
    setHasResults(false);
    onClear();
  };

  return (
    <div className="flex items-center gap-2">
      <div className="relative flex-1">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          className="input-field pl-9"
          placeholder="Search emails by subject, body, recipient..."
        />
        <svg
          className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
      </div>
      <button
        onClick={handleSearch}
        disabled={searching || !query.trim()}
        className="btn-primary text-sm py-2"
      >
        {searching ? (
          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
        ) : (
          "Search"
        )}
      </button>
      {hasResults && (
        <button onClick={handleClear} className="btn-secondary text-sm py-2">
          Clear
        </button>
      )}
    </div>
  );
}
