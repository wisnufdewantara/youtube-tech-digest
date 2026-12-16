"use client";

import { Flame, Search, X } from "lucide-react";
import { TOPIC_TAGS, type Channel } from "@/lib/types";

interface FilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  selectedTopic: string;
  onTopicChange: (topic: string) => void;
  selectedChannel: string;
  onChannelChange: (channelId: string) => void;
  channels: Channel[];
  topicCounts: Record<string, number>;
  topTools: Array<{ name: string; count: number }>;
  totalFiltered: number;
  totalVideos: number;
}

export function FilterBar({
  search,
  onSearchChange,
  selectedTopic,
  onTopicChange,
  selectedChannel,
  onChannelChange,
  channels,
  topicCounts,
  topTools,
  totalFiltered,
  totalVideos,
}: FilterBarProps) {
  const hasFilters =
    Boolean(search.trim()) ||
    selectedTopic !== "all" ||
    selectedChannel !== "all";

  return (
    <section
      aria-label="Search and filter summaries"
      className="space-y-4 border border-[#D4D4D4] bg-white p-5"
    >
      <div className="flex flex-col gap-3 md:flex-row">
        {/* Large, High-Contrast Search Input */}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#005A9E]" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by keyword, topic, or tool name (e.g. Claude, MCP, OpenAI)..."
            className="w-full border-2 border-[#A3A3A3] bg-[#F4F4F4] py-3 pl-11 pr-10 text-base text-[#1F1F1F] placeholder:text-[#666666] focus:border-[#0078D7] focus:bg-white focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 bg-[#0078D7] p-1 text-white hover:bg-[#D13438]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Channel Dropdown */}
        <select
          value={selectedChannel}
          onChange={(e) => onChannelChange(e.target.value)}
          aria-label="Filter by channel"
          className="border-2 border-[#A3A3A3] bg-[#F4F4F4] px-4 py-3 text-base font-semibold text-[#1F1F1F] focus:border-[#0078D7] focus:bg-white focus:outline-none md:w-64"
        >
          <option value="all">All Channels ({channels.length})</option>
          {channels.map((ch) => (
            <option key={ch.channel_id} value={ch.channel_id}>
              {ch.name}
            </option>
          ))}
        </select>
      </div>

      {/* Topic Filter Tiles + Result Count */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onTopicChange("all")}
            className={`border-2 px-3.5 py-1.5 text-sm font-bold transition ${
              selectedTopic === "all"
                ? "border-[#0078D7] bg-[#0078D7] text-white"
                : "border-[#D4D4D4] bg-[#F4F4F4] text-[#1F1F1F] hover:border-[#0078D7]"
            }`}
          >
            All Topics ({totalVideos})
          </button>
          {TOPIC_TAGS.map((tag) => {
            const count = topicCounts[tag] || 0;
            const active = selectedTopic === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => onTopicChange(active ? "all" : tag)}
                className={`border-2 px-3.5 py-1.5 text-sm font-bold transition ${
                  active
                    ? "border-[#D13438] bg-[#D13438] text-white"
                    : "border-[#D4D4D4] bg-white text-[#4A4A4A] hover:border-[#0078D7] hover:text-[#1F1F1F]"
                }`}
              >
                {tag} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-sm font-semibold text-[#4A4A4A]">
          <span>
            Showing <strong className="text-[#1F1F1F]">{totalFiltered}</strong>{" "}
            of {totalVideos}
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                onSearchChange("");
                onTopicChange("all");
                onChannelChange("all");
              }}
              className="border border-[#0078D7] bg-[#0078D7] px-3 py-1 text-xs font-bold uppercase tracking-wide text-white hover:bg-[#D13438] hover:border-[#D13438]"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Collective Top Mentioned Tools & Keywords */}
      {topTools.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-[#D4D4D4] pt-3.5">
          <span className="mr-1 inline-flex items-center gap-1.5 text-sm font-bold text-[#1F1F1F]">
            <Flame className="h-4 w-4 text-[#D13438]" />
            Top tools mentioned:
          </span>
          {topTools.map((tool) => {
            const isActive =
              search.trim().toLowerCase() === tool.name.toLowerCase();
            return (
              <button
                key={tool.name}
                type="button"
                onClick={() => onSearchChange(isActive ? "" : tool.name)}
                className={`border px-2.5 py-1 font-mono text-xs font-bold transition ${
                  isActive
                    ? "border-[#D13438] bg-[#D13438] text-white"
                    : "border-[#A3A3A3] bg-[#F4F4F4] text-[#0078D7] hover:border-[#0078D7] hover:bg-[#0078D7] hover:text-white"
                }`}
              >
                {tool.name} ({tool.count})
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
