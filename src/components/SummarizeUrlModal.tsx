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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1F1F]/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Summarize any YouTube URL"
    >
      <div className="w-full max-w-lg overflow-hidden border-2 border-[#0078D7] bg-white">
        <div className="flex items-center justify-between bg-[#0078D7] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center bg-[#D13438] text-white">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold">Summarize Any YouTube Video</h2>
              <p className="text-xs text-[#E6E6E6]">
                Paste a YouTube link for an instant AI summary.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="border border-white/40 bg-[#008272] p-2 text-white hover:bg-[#D13438]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label
              htmlFor="yt-url-modal-input"
              className="mb-1.5 block text-sm font-bold text-[#1F1F1F]"
            >
              YouTube Video Link
            </label>
            <input
              id="yt-url-modal-input"
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full border-2 border-[#A3A3A3] bg-[#F4F4F4] px-4 py-3 text-base text-[#1F1F1F] placeholder:text-[#666666] focus:border-[#0078D7] focus:bg-white focus:outline-none"
              required
            />
          </div>

          {error && (
            <p className="border-l-4 border-[#C81E1E] bg-[#FEF2F2] px-3.5 py-2.5 text-sm font-semibold text-[#991B1B]">
              {error}
            </p>
          )}
          {notice && (
            <p className="border-l-4 border-[#107C10] bg-[#F0FDF4] px-3.5 py-2.5 text-sm font-semibold text-[#166534]">
              {notice}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="border-2 border-[#A3A3A3] bg-white px-4 py-2.5 text-sm font-bold text-[#1F1F1F] hover:border-[#0078D7]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 bg-[#D13438] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#A4262C] disabled:opacity-50"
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
