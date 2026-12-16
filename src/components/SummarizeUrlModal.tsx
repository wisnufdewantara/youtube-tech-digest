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
          ? "Loaded instant summary from cache."
          : "Summary created and added to the digest!"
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1A2E]/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Summarize any YouTube URL"
    >
      <div className="w-full max-w-lg overflow-hidden border-2 border-[#133863] bg-white">
        <div className="flex items-center justify-between bg-[#133863] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center bg-[#F28E1E] text-white">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold">Summarize Any YouTube Video</h2>
              <p className="text-xs text-[#E1EBF5]">
                Paste a YouTube link for an instant AI summary.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="border border-white/40 bg-[#1A4278] p-2 text-white hover:bg-[#F28E1E]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label
              htmlFor="yt-url-modal-input"
              className="mb-1.5 block text-sm font-bold text-[#0C1A2E]"
            >
              YouTube Video Link
            </label>
            <input
              id="yt-url-modal-input"
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full border-2 border-[#9FB3CC] bg-[#F2F5F9] px-4 py-3 text-base text-[#0C1A2E] placeholder:text-[#5B7290] focus:border-[#133863] focus:bg-white focus:outline-none"
              required
            />
          </div>

          {error && (
            <p className="border-l-4 border-[#C81E1E] bg-[#FEF2F2] px-3.5 py-2.5 text-sm font-semibold text-[#991B1B]">
              {error}
            </p>
          )}
          {notice && (
            <p className="border-l-4 border-[#15803D] bg-[#F0FDF4] px-3.5 py-2.5 text-sm font-semibold text-[#166534]">
              {notice}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="border-2 border-[#9FB3CC] bg-white px-4 py-2.5 text-sm font-bold text-[#0C1A2E] hover:border-[#133863]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 bg-[#F28E1E] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#D97706] disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Summarizing...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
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
