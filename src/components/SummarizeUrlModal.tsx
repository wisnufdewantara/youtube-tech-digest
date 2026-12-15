"use client";

import { useState } from "react";
import { Loader2, Sparkles, X } from "lucide-react";
import type { VideoDigest } from "@/lib/types";

interface SummarizeUrlModalProps {
  open: boolean;
  onClose: () => void;
  onVideoSummarized: (video: VideoDigest) => void;
}

export function SummarizeUrlModal({
  open,
  onClose,
  onVideoSummarized,
}: SummarizeUrlModalProps) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = (await res.json()) as {
        video?: VideoDigest;
        cached?: boolean;
        via?: string;
        error?: string;
      };
      if (!res.ok || !data.video) {
        throw new Error(data.error || "Could not summarize that YouTube video.");
      }

      onVideoSummarized(data.video);
      setNotice(
        data.cached
          ? "Loaded instant summary from Supabase cache (0 LLM tokens used)."
          : `Summarized via ${data.via === "n8n_webhook" ? "n8n workflow" : "OpenRouter"} and saved to digest!`
      );
      setUrl("");
      setTimeout(() => {
        onClose();
        setNotice(null);
      }, 900);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to summarize video."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Summarize any YouTube URL"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Summarize Any YouTube Video
              </h2>
              <p className="text-xs text-zinc-400">
                Paste a link to generate an on-demand AI summary and save it to the digest.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label
              htmlFor="yt-url-input"
              className="mb-1.5 block text-xs font-medium text-zinc-400"
            >
              YouTube Video URL or ID
            </label>
            <input
              id="yt-url-input"
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/50 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              required
            />
          </div>

          {error && (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}
          {notice && (
            <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
              {notice}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Summarizing (10–25s)...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Summarize Video
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
