"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Info,
  XCircle,
} from "lucide-react";
import type { FetchRun } from "@/lib/types";

interface StatusBannerProps {
  latestRun: FetchRun | null;
  dbConfigured: boolean;
  dbError: string | null;
  activeChannelsCount: number;
  totalVideosCount: number;
}

function formatRelativeTime(iso: string | null): string {
  if (!iso) return "never";
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function StatusBanner({
  latestRun,
  dbConfigured,
  dbError,
  activeChannelsCount,
  totalVideosCount,
}: StatusBannerProps) {
  const [showDetails, setShowDetails] = useState(false);

  if (!dbConfigured || dbError) {
    return (
      <div className="border-l-4 border-[#F28E1E] bg-[#FFF7ED] px-5 py-4 text-base text-[#0C1A2E]">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#D97706]" />
          <div className="space-y-1">
            <p className="font-bold text-[#0C1A2E]">
              {!dbConfigured
                ? "Database not connected yet"
                : "Database connection notice"}
            </p>
            <p className="text-sm text-[#2B4263]">
              {dbError ||
                "Configure Supabase environment variables to load automated video summaries."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!latestRun) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#CFD9E6] border-l-4 border-l-[#285B94] bg-white px-5 py-3.5 text-sm text-[#0C1A2E]">
        <div className="flex items-center gap-2.5">
          <Info className="h-5 w-5 shrink-0 text-[#285B94]" />
          <span>
            Tracking <strong>{activeChannelsCount}</strong> channels ·{" "}
            <strong>{totalVideosCount}</strong> videos cached · Awaiting first
            scheduled fetch.
          </span>
        </div>
        <span className="font-mono text-xs font-semibold uppercase tracking-wide text-[#2B4263]">
          Auto-fetch: every 2h
        </span>
      </div>
    );
  }

  const isFailed = latestRun.status === "failed";
  const isPartial = latestRun.status === "partial";
  const hasErrors = (latestRun.error_details?.length ?? 0) > 0;

  const accentClass = isFailed
    ? "border-l-[#C81E1E] bg-[#FEF2F2]"
    : isPartial
      ? "border-l-[#F28E1E] bg-[#FFFBEB]"
      : "border-l-[#15803D] bg-white";

  return (
    <div
      className={`border border-[#CFD9E6] border-l-4 px-5 py-3.5 text-sm text-[#0C1A2E] ${accentClass}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {isFailed ? (
            <XCircle className="h-5 w-5 shrink-0 text-[#C81E1E]" />
          ) : isPartial ? (
            <AlertTriangle className="h-5 w-5 shrink-0 text-[#D97706]" />
          ) : (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#15803D]" />
          )}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-bold text-[#0C1A2E]">
              {isFailed
                ? "Last auto-fetch hit a limit"
                : isPartial
                  ? "Last auto-fetch completed with partial fallbacks"
                  : "Auto-fetch pipeline healthy"}
            </span>
            <span className="text-[#9FB3CC]">|</span>
            <span className="text-[#2B4263]">
              {latestRun.summary_message ||
                `Checked ${latestRun.channels_checked} channels, ${latestRun.videos_summarized} summarized.`}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-medium text-[#2B4263]">
          <span className="inline-flex items-center gap-1.5 font-mono">
            <Clock className="h-4 w-4 text-[#285B94]" />
            Synced{" "}
            {formatRelativeTime(latestRun.finished_at || latestRun.started_at)}
          </span>
          {hasErrors && (
            <button
              type="button"
              onClick={() => setShowDetails((prev) => !prev)}
              className="inline-flex items-center gap-1 border border-[#9FB3CC] bg-white px-2.5 py-1 text-xs font-semibold text-[#0C1A2E] hover:bg-[#F2F5F9]"
            >
              {latestRun.error_details.length} notice
              {latestRun.error_details.length > 1 ? "s" : ""}
              {showDetails ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {showDetails && hasErrors && (
        <div className="mt-3 space-y-2 border-t border-[#CFD9E6] pt-3 font-mono text-xs">
          {latestRun.error_details.map((err, idx) => (
            <div
              key={idx}
              className="border border-[#CFD9E6] bg-[#F2F5F9] px-3 py-2 text-[#0C1A2E]"
            >
              <span className="font-bold text-[#D97706]">
                [{err.stage || "pipeline"}]
              </span>{" "}
              {err.channel || err.title || err.video_id ? (
                <span className="font-semibold">
                  {err.channel || err.title || err.video_id}:{" "}
                </span>
              ) : null}
              <span className="text-[#2B4263]">{err.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
