"use client";

import { useState } from "react";
import Image from "next/image";
import {
  AlertCircle,
  Calendar,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Link2,
  Play,
  Sparkles,
  Wrench,
} from "lucide-react";
import type { VideoDigest } from "@/lib/types";

interface VideoCardProps {
  video: VideoDigest;
  onSelectTool: (tool: string) => void;
  onSelectTopic: (topic: string) => void;
  onSelectChannel: (channelId: string) => void;
}

const TOPIC_COLORS: Record<string, string> = {
  "AI models": "border-violet-500/30 bg-violet-500/15 text-violet-300",
  "AI coding tools": "border-sky-500/30 bg-sky-500/15 text-sky-300",
  MCP: "border-emerald-500/30 bg-emerald-500/15 text-emerald-300",
  frameworks: "border-amber-500/30 bg-amber-500/15 text-amber-300",
  "dev tooling": "border-cyan-500/30 bg-cyan-500/15 text-cyan-300",
  other: "border-zinc-700 bg-zinc-800/80 text-zinc-300",
};

function formatDate(iso: string): { relative: string; exact: string } {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { relative: "", exact: "" };
  const diffMs = Date.now() - date.getTime();
  const hrs = Math.floor(diffMs / 3600000);
  let relative: string;
  if (hrs < 1) relative = "Just now";
  else if (hrs < 24) relative = `${hrs}h ago`;
  else {
    const days = Math.floor(hrs / 24);
    relative = days === 1 ? "Yesterday" : `${days}d ago`;
  }
  const exact = date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return { relative, exact };
}

export function VideoCard({
  video,
  onSelectTool,
  onSelectTopic,
  onSelectChannel,
}: VideoCardProps) {
  const [copiedType, setCopiedType] = useState<"summary" | "url" | null>(null);
  const { relative, exact } = formatDate(video.published_at);
  const tagClass =
    TOPIC_COLORS[video.topic_tag] || TOPIC_COLORS.other;
  const isFailed = video.status === "failed";
  const isFallback =
    video.status === "fallback_summarized" ||
    video.content_source === "metadata_fallback";

  async function handleCopy(type: "summary" | "url") {
    const text =
      type === "url"
        ? video.url
        : [
            `### ${video.title}`,
            `**Channel:** ${video.channel_name} | **Topic:** ${video.topic_tag}`,
            `**TL;DR:** ${video.tldr || "N/A"}`,
            video.key_points.length > 0
              ? `**Key Points:**\n${video.key_points.map((p) => `- ${p}`).join("\n")}`
              : "",
            video.tools_mentioned.length > 0
              ? `**Tools / Models:** ${video.tools_mentioned.join(", ")}`
              : "",
            `**Watch:** ${video.url}`,
          ]
            .filter(Boolean)
            .join("\n\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Clipboard API unavailable in non-secure context
    }
  }

  return (
    <article className="group rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-4 sm:p-5 transition hover:border-zinc-700 hover:bg-zinc-900/80">
      <div className="flex flex-col gap-4 lg:flex-row lg:gap-5">
        {/* Thumbnail Column */}
        <a
          href={video.url}
          target="_blank"
          rel="noopener noreferrer"
          className="relative block aspect-video w-full shrink-0 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 lg:w-72"
        >
          <Image
            src={video.thumbnail_url}
            alt={video.title}
            fill
            sizes="(max-width: 1024px) 100vw, 288px"
            className="object-cover transition duration-300 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          <div className="absolute inset-0 flex items-center justify-center opacity-0 transition group-hover:opacity-100">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/90 text-zinc-950 shadow-lg">
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            </span>
          </div>
          <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2 text-[11px] font-medium text-zinc-100">
            <span className="truncate rounded-md bg-black/70 px-2 py-0.5 backdrop-blur-sm">
              {video.channel_name}
            </span>
            <span className="shrink-0 rounded-md bg-black/70 px-2 py-0.5 font-mono text-zinc-300 backdrop-blur-sm">
              {relative}
            </span>
          </div>
        </a>

        {/* Content Column */}
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
          <div className="space-y-3">
            {/* Meta Row: Topic Tag + Source Status + Date */}
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => onSelectTopic(video.topic_tag)}
                className={`rounded-full border px-2.5 py-0.5 font-medium transition hover:brightness-110 ${tagClass}`}
              >
                {video.topic_tag}
              </button>

              {video.is_on_demand && (
                <span className="inline-flex items-center gap-1 rounded-full border border-fuchsia-500/30 bg-fuchsia-500/10 px-2 py-0.5 font-medium text-fuchsia-300">
                  <Sparkles className="h-3 w-3" />
                  On-Demand
                </span>
              )}

              {isFailed ? (
                <span
                  title={video.error_message || "Summarization failed"}
                  className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-rose-300"
                >
                  <AlertCircle className="h-3 w-3" />
                  Retry pending
                </span>
              ) : isFallback ? (
                <span
                  title={
                    video.error_message ||
                    "No captions available; summarized from description"
                  }
                  className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-amber-300"
                >
                  <FileText className="h-3 w-3" />
                  From description — no captions
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-950/60 px-2 py-0.5 text-zinc-400">
                  Transcript
                </span>
              )}

              <button
                type="button"
                onClick={() => onSelectChannel(video.channel_id)}
                className="text-zinc-400 hover:text-zinc-200 transition"
              >
                {video.channel_name}
              </button>

              <span className="ml-auto inline-flex items-center gap-1 font-mono text-zinc-500">
                <Calendar className="h-3 w-3" />
                {exact}
              </span>
            </div>

            {/* Video Title */}
            <h2 className="text-base sm:text-lg font-semibold leading-snug text-zinc-100">
              <a
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-emerald-300 transition"
              >
                {video.title}
              </a>
            </h2>

            {/* One-Sentence TL;DR */}
            <div
              className={`rounded-lg border-l-2 px-3 py-2 text-sm leading-relaxed ${
                isFailed
                  ? "border-rose-500/70 bg-rose-500/5 text-rose-200"
                  : "border-emerald-500/70 bg-zinc-950/70 text-zinc-200"
              }`}
            >
              <span className="mr-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                TL;DR
              </span>
              {video.tldr || "Summary unavailable."}
            </div>

            {/* 3-5 Key Points */}
            {video.key_points.length > 0 && (
              <ul className="space-y-1.5 text-sm text-zinc-300">
                {video.key_points.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-2 leading-relaxed">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400/80" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Footer: Tools Mentioned + Watch Link */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/80 pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {video.tools_mentioned.length > 0 ? (
                <>
                  <Wrench className="mr-0.5 h-3.5 w-3.5 text-zinc-500" />
                  {video.tools_mentioned.map((tool) => (
                    <button
                      key={tool}
                      type="button"
                      onClick={() => onSelectTool(tool)}
                      title={`Filter by "${tool}"`}
                      className="rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-[11px] text-zinc-300 transition hover:border-emerald-500/40 hover:text-emerald-300"
                    >
                      {tool}
                    </button>
                  ))}
                </>
              ) : (
                <span className="font-mono text-[11px] text-zinc-500">
                  No specific tools named
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {video.model_used && (
                <span className="hidden md:inline font-mono text-[10px] text-zinc-600">
                  {video.model_used.replace(":free", "")}
                </span>
              )}
              <button
                type="button"
                onClick={() => handleCopy("summary")}
                title="Copy Markdown summary"
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
              >
                {copiedType === "summary" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Summary</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleCopy("url")}
                title="Copy YouTube link"
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
              >
                {copiedType === "url" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Copy Link</span>
                  </>
                )}
              </button>
              <a
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/80 px-3 py-1.5 text-xs font-medium text-zinc-100 transition hover:border-emerald-500/50 hover:bg-emerald-500/15 hover:text-emerald-200"
              >
                Watch on YouTube
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
