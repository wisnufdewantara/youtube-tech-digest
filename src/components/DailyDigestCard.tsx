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
    <section className="border-2 border-[#5C2D91] bg-white">
      {/* Solid Metro Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#5C2D91] px-5 py-3.5 text-white">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center bg-[#0078D7] text-white">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold uppercase tracking-wide">
              What Happened Today — Daily Briefing
            </h2>
            <p className="text-xs text-[#E6E6E6]">
              {dailyDigest
                ? `${dailyDigest.digest_date} · Combined summary of ${dailyDigest.video_count} recent videos`
                : "Generate a quick briefing across all recent videos"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 border-2 border-white bg-[#008272] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#D13438] hover:border-[#D13438] disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          {loading
            ? "Updating..."
            : dailyDigest
              ? "Refresh Brief"
              : "Generate Brief"}
        </button>
      </div>

      <div className="p-5 sm:p-6">
        {error && (
          <p className="mb-4 border-l-4 border-[#C81E1E] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#991B1B]">
            {error}
          </p>
        )}

        {dailyDigest && (
          <div className="space-y-4">
            <h3 className="text-xl font-bold leading-snug text-[#1F1F1F]">
              {dailyDigest.headline}
            </h3>
            <p className="text-base leading-relaxed text-[#4A4A4A]">
              {dailyDigest.summary}
            </p>

            {dailyDigest.highlights.length > 0 && (
              <ul className="grid gap-3 sm:grid-cols-2">
                {dailyDigest.highlights.map((item, idx) => (
                  <li
                    key={idx}
                    className="border border-[#D4D4D4] border-l-4 border-l-[#005A9E] bg-[#F4F4F4] px-4 py-3 text-sm font-medium leading-relaxed text-[#1F1F1F]"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            )}

            {dailyDigest.top_tools.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-[#D4D4D4] pt-4">
                <span className="mr-1 text-sm font-bold text-[#1F1F1F]">
                  Topics & tools in today&apos;s news:
                </span>
                {dailyDigest.top_tools.map((tool) => (
                  <button
                    key={tool}
                    type="button"
                    onClick={() => onSelectTool(tool)}
                    className="border border-[#0078D7] bg-[#F4F4F4] px-3 py-1 font-mono text-xs font-bold text-[#0078D7] transition hover:bg-[#0078D7] hover:text-white"
                  >
                    {tool}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
