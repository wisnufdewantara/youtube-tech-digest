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

const TOPIC_ACCENT: Record<string, { badge: string; border: string }> = {
  "AI models": {
    badge: "bg-[#133863] text-white",
    border: "border-l-[#133863]",
  },
  "AI coding tools": {
    badge: "bg-[#285B94] text-white",
    border: "border-l-[#285B94]",
  },
  MCP: {
    badge: "bg-[#0F766E] text-white",
    border: "border-l-[#0F766E]",
  },
  frameworks: {
    badge: "bg-[#F28E1E] text-white",
    border: "border-l-[#F28E1E]",
  },
  "dev tooling": {
    badge: "bg-[#1A4278] text-white",
    border: "border-l-[#1A4278]",
  },
  other: {
    badge: "bg-[#475569] text-white",
    border: "border-l-[#475569]",
  },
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
  const accent = TOPIC_ACCENT[video.topic_tag] || TOPIC_ACCENT.other;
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
      // Clipboard API unavailable
    }
  }

  return (
    <article
      className={`border border-[#CFD9E6] border-l-[6px] bg-white p-5 sm:p-6 transition hover:border-[#133863] ${accent.border}`}
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:gap-6">
        {/* Sharp Metro Thumbnail */}
        <a
          href={video.url}
          target="_blank"
          rel="noopener noreferrer"
          className="group relative block aspect-video w-full shrink-0 overflow-hidden border border-[#CFD9E6] bg-[#0C1A2E] lg:w-80"
        >
          <Image
            src={video.thumbnail_url}
            alt={video.title}
            fill
            sizes="(max-width: 1024px) 100vw, 320px"
            className="object-cover transition duration-200 group-hover:scale-[1.02]"
          />
          <div className="absolute inset-0 flex items-center justify-center bg-[#0C1A2E]/35 opacity-0 transition group-hover:opacity-100">
            <span className="flex h-14 w-14 items-center justify-center bg-[#F28E1E] text-white">
              <Play className="ml-0.5 h-7 w-7 fill-current" />
            </span>
          </div>
          <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between gap-2 bg-[#0C1A2E]/90 px-3 py-1.5 text-xs font-bold text-white">
            <span className="truncate">{video.channel_name}</span>
            <span className="shrink-0 font-mono text-[#F28E1E]">{relative}</span>
          </div>
        </a>

        {/* Content Column */}
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
          <div className="space-y-3.5">
            {/* Meta Row */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <button
                type="button"
                onClick={() => onSelectTopic(video.topic_tag)}
                className={`px-3 py-1 uppercase tracking-wide transition hover:opacity-90 ${accent.badge}`}
              >
                {video.topic_tag}
              </button>

              {video.is_on_demand && (
                <span className="inline-flex items-center gap-1 bg-[#F28E1E] px-2.5 py-1 uppercase tracking-wide text-white">
                  <Sparkles className="h-3.5 w-3.5" />
                  On-Demand
                </span>
              )}

              {isFailed ? (
                <span
                  title={video.error_message || "Summarization failed"}
                  className="inline-flex items-center gap-1 border border-[#C81E1E] bg-[#FEF2F2] px-2.5 py-1 text-[#991B1B]"
                >
                  <AlertCircle className="h-3.5 w-3.5" />
                  Retry pending
                </span>
              ) : isFallback ? (
                <span
                  title={
                    video.error_message ||
                    "No captions available; summarized from description"
                  }
                  className="inline-flex items-center gap-1 border border-[#D97706] bg-[#FFFBEB] px-2.5 py-1 text-[#92400E]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  From description — no captions
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 border border-[#15803D] bg-[#F0FDF4] px-2.5 py-1 text-[#166534]">
                  Full Transcript
                </span>
              )}

              <button
                type="button"
                onClick={() => onSelectChannel(video.channel_id)}
                className="text-sm font-bold text-[#285B94] underline-offset-2 hover:underline"
              >
                {video.channel_name}
              </button>

              <span className="ml-auto inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#2B4263]">
                <Calendar className="h-3.5 w-3.5 text-[#285B94]" />
                {exact}
              </span>
            </div>

            {/* Large Clear Video Title */}
            <h2 className="text-xl font-bold leading-snug text-[#0C1A2E]">
              <a
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#285B94] hover:underline"
              >
                {video.title}
              </a>
            </h2>

            {/* High-Contrast TL;DR Box */}
            <div
              className={`border-l-4 px-4 py-3 text-base leading-relaxed ${
                isFailed
                  ? "border-[#C81E1E] bg-[#FEF2F2] text-[#991B1B]"
                  : "border-[#F28E1E] bg-[#F2F5F9] text-[#0C1A2E]"
              }`}
            >
              <span className="mr-2 bg-[#133863] px-2 py-0.5 font-mono text-xs font-bold uppercase tracking-wider text-white">
                TL;DR
              </span>
              <span className="font-medium">
                {video.tldr || "Summary unavailable."}
              </span>
            </div>

            {/* 3-5 Key Points (Large, Legible Bullets) */}
            {video.key_points.length > 0 && (
              <ul className="space-y-2 text-base text-[#1E293B]">
                {video.key_points.map((point, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 leading-relaxed"
                  >
                    <span className="mt-2.5 h-2 w-2 shrink-0 bg-[#133863]" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Footer: Tools Mentioned + Large Touch-Friendly Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#CFD9E6] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {video.tools_mentioned.length > 0 ? (
                <>
                  <Wrench className="h-4 w-4 text-[#285B94]" />
                  {video.tools_mentioned.map((tool) => (
                    <button
                      key={tool}
                      type="button"
                      onClick={() => onSelectTool(tool)}
                      title={`Filter videos mentioning "${tool}"`}
                      className="border border-[#9FB3CC] bg-[#F2F5F9] px-2.5 py-1 font-mono text-xs font-bold text-[#133863] transition hover:border-[#133863] hover:bg-[#133863] hover:text-white"
                    >
                      {tool}
                    </button>
                  ))}
                </>
              ) : (
                <span className="text-xs font-medium text-[#5B7290]">
                  No specific tools named
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy("summary")}
                className="inline-flex items-center gap-1.5 border-2 border-[#133863] bg-white px-3.5 py-2 text-sm font-bold text-[#133863] transition hover:bg-[#133863] hover:text-white"
              >
                {copiedType === "summary" ? (
                  <>
                    <Check className="h-4 w-4 text-[#15803D]" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>Copy Summary</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleCopy("url")}
                className="inline-flex items-center gap-1.5 border-2 border-[#9FB3CC] bg-[#F2F5F9] px-3.5 py-2 text-sm font-bold text-[#0C1A2E] transition hover:border-[#133863] hover:bg-white"
              >
                {copiedType === "url" ? (
                  <>
                    <Check className="h-4 w-4 text-[#15803D]" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Link2 className="h-4 w-4" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>

              <a
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 bg-[#F28E1E] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#D97706]"
              >
                Watch on YouTube
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
