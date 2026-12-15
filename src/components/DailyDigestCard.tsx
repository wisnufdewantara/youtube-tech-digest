"use client";

import { useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import type { DailyDigest } from "@/lib/types";

interface DailyDigestCardProps {
  dailyDigest: DailyDigest | null;
  hasVideos: boolean;
  onRefresh: () => Promise<void>;
  onSelectTool: (tool: string) => void;
}

export function DailyDigestCard({
  dailyDigest,
  hasVideos,
  onRefresh,
  onSelectTool,
}: DailyDigestCardProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRefresh() {
    setLoading(true);
    setError(null);
    try {
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not generate daily digest."
      );
    } finally {
      setLoading(false);
    }
  }

  if (!dailyDigest && !hasVideos) return null;

  return (
    <section className="rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/[0.07] via-zinc-900/70 to-zinc-900/50 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              What Happened Today
            </h2>
            <p className="font-mono text-[11px] text-zinc-400">
              {dailyDigest
                ? `${dailyDigest.digest_date} · Synthesized from ${dailyDigest.video_count} videos`
                : "Generate a 20-second cross-video developer briefing"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          {loading
            ? "Synthesizing..."
            : dailyDigest
              ? "Refresh Brief"
              : "Generate Daily Brief"}
        </button>
      </div>

      {error && (
        <p className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      )}

      {dailyDigest && (
        <div className="mt-4 space-y-3">
          <h3 className="text-base font-semibold text-emerald-100">
            {dailyDigest.headline}
          </h3>
          <p className="text-sm leading-relaxed text-zinc-300">
            {dailyDigest.summary}
          </p>

          {dailyDigest.highlights.length > 0 && (
            <ul className="grid gap-2 sm:grid-cols-2">
              {dailyDigest.highlights.map((item, idx) => (
                <li
                  key={idx}
                  className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3 py-2 text-xs leading-relaxed text-zinc-300"
                >
                  {item}
                </li>
              ))}
            </ul>
          )}

          {dailyDigest.top_tools.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="mr-1 font-mono text-[11px] text-zinc-500">
                Trending tools:
              </span>
              {dailyDigest.top_tools.map((tool) => (
                <button
                  key={tool}
                  type="button"
                  onClick={() => onSelectTool(tool)}
                  className="rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] text-emerald-300 transition hover:bg-emerald-500/20"
                >
                  {tool}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
