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
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div className="space-y-1">
            <p className="font-medium text-amber-100">
              {!dbConfigured
                ? "Database not connected yet"
                : "Database connection notice"}
            </p>
            <p className="text-xs text-amber-200/80">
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
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-xs text-zinc-300 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 text-sky-400 shrink-0" />
          <span>
            Tracking <strong className="text-zinc-100">{activeChannelsCount}</strong>{" "}
            channels · <strong className="text-zinc-100">{totalVideosCount}</strong>{" "}
            videos cached · Awaiting first scheduled n8n fetch run.
          </span>
        </div>
        <span className="font-mono text-[11px] text-zinc-500">
          Auto-fetch: every 2h via n8n
        </span>
      </div>
    );
  }

  const isFailed = latestRun.status === "failed";
  const isPartial = latestRun.status === "partial";
  const hasErrors = (latestRun.error_details?.length ?? 0) > 0;

  const containerStyle = isFailed
    ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
    : isPartial
      ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
      : "border-emerald-500/20 bg-emerald-500/[0.06] text-zinc-300";

  return (
    <div className={`rounded-xl border px-4 py-3 text-xs ${containerStyle}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {isFailed ? (
            <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
          ) : isPartial ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          )}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-medium text-zinc-100">
              {isFailed
                ? "Last auto-fetch hit a limit"
                : isPartial
                  ? "Last auto-fetch completed with partial fallbacks"
                  : "Auto-fetch pipeline healthy"}
            </span>
            <span className="text-zinc-400">·</span>
            <span className="text-zinc-300">
              {latestRun.summary_message ||
                `Checked ${latestRun.channels_checked} channels, ${latestRun.videos_summarized} summarized.`}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-[11px] text-zinc-400">
          <span className="inline-flex items-center gap-1 font-mono">
            <Clock className="h-3 w-3" />
            Synced {formatRelativeTime(latestRun.finished_at || latestRun.started_at)}
          </span>
          {hasErrors && (
            <button
              type="button"
              onClick={() => setShowDetails((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-md border border-current/20 px-2 py-0.5 font-medium hover:bg-white/5 transition"
            >
              {latestRun.error_details.length} notice
              {latestRun.error_details.length > 1 ? "s" : ""}
              {showDetails ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>
          )}
        </div>
      </div>

      {showDetails && hasErrors && (
        <div className="mt-3 space-y-1.5 border-t border-white/10 pt-2.5 font-mono text-[11px]">
          {latestRun.error_details.map((err, idx) => (
            <div
              key={idx}
              className="rounded-md bg-black/30 px-2.5 py-1.5 text-zinc-300"
            >
              <span className="text-amber-300">[{err.stage || "pipeline"}]</span>{" "}
              {err.channel || err.title || err.video_id ? (
                <span className="text-zinc-100">
                  {err.channel || err.title || err.video_id}:{" "}
                </span>
              ) : null}
              <span className="text-zinc-400">{err.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
