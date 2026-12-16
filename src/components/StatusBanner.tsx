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

function cleanErrorMessage(raw: string): string {
  if (!raw) return "Unknown error";
  if (raw.includes("<!DOCTYPE html") || raw.includes("<html")) {
    const codeMatch = raw.match(/\b(429|500|502|503|504)\b/);
    return codeMatch
      ? `Upstream service temporarily returned HTTP ${codeMatch[1]} (will retry automatically on next run).`
      : "Upstream service temporarily unavailable (will retry automatically on next run).";
  }
  return raw.length > 180 ? `${raw.slice(0, 180)}...` : raw;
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
      <div className="border-l-4 border-[#D13438] bg-[#FFF7ED] px-5 py-4 text-base text-[#1F1F1F]">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#A4262C]" />
          <div className="space-y-1">
            <p className="font-bold text-[#1F1F1F]">
              {!dbConfigured
                ? "Database not connected yet"
                : "Database connection notice"}
            </p>
            <p className="text-sm text-[#4A4A4A]">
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
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#D4D4D4] border-l-4 border-l-[#005A9E] bg-white px-5 py-3.5 text-sm text-[#1F1F1F]">
        <div className="flex items-center gap-2.5">
          <Info className="h-5 w-5 shrink-0 text-[#005A9E]" />
          <span>
            Tracking <strong>{activeChannelsCount}</strong> channels ·{" "}
            <strong>{totalVideosCount}</strong> videos cached · Awaiting first
            scheduled fetch.
          </span>
        </div>
        <span className="font-mono text-xs font-semibold uppercase tracking-wide text-[#4A4A4A]">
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
      ? "border-l-[#D13438] bg-[#FFFBEB]"
      : "border-l-[#107C10] bg-white";

  return (
    <div
      className={`border border-[#D4D4D4] border-l-4 px-5 py-3.5 text-sm text-[#1F1F1F] ${accentClass}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {isFailed ? (
            <XCircle className="h-5 w-5 shrink-0 text-[#C81E1E]" />
          ) : isPartial ? (
            <AlertTriangle className="h-5 w-5 shrink-0 text-[#A4262C]" />
          ) : (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#107C10]" />
          )}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-bold text-[#1F1F1F]">
              {isFailed
                ? "Last auto-fetch hit a limit"
                : isPartial
                  ? "Last auto-fetch completed with partial fallbacks"
                  : "Auto-fetch pipeline healthy"}
            </span>
            <span className="text-[#A3A3A3]">|</span>
            <span className="text-[#4A4A4A]">
              {latestRun.summary_message ||
                `Checked ${latestRun.channels_checked} channels, ${latestRun.videos_summarized} summarized.`}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-medium text-[#4A4A4A]">
          <span className="inline-flex items-center gap-1.5 font-mono">
            <Clock className="h-4 w-4 text-[#005A9E]" />
            Synced{" "}
            {formatRelativeTime(latestRun.finished_at || latestRun.started_at)}
          </span>
          {hasErrors && (
            <button
              type="button"
              onClick={() => setShowDetails((prev) => !prev)}
              className="inline-flex items-center gap-1 border border-[#A3A3A3] bg-white px-2.5 py-1 text-xs font-semibold text-[#1F1F1F] hover:bg-[#F4F4F4]"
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
        <div className="mt-3 space-y-2 border-t border-[#D4D4D4] pt-3 font-mono text-xs">
          {latestRun.error_details.map((err, idx) => (
            <div
              key={idx}
              className="border border-[#D4D4D4] bg-[#F4F4F4] px-3 py-2 text-[#1F1F1F]"
            >
              <span className="font-bold text-[#A4262C]">
                [{err.stage || "pipeline"}]
              </span>{" "}
              {err.channel || err.title || err.video_id ? (
                <span className="font-semibold">
                  {err.channel || err.title || err.video_id}:{" "}
                </span>
              ) : null}
              <span className="text-[#4A4A4A]">
                {cleanErrorMessage(err.message)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
