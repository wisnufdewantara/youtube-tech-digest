"use client";

import { Search, X } from "lucide-react";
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
  totalFiltered,
  totalVideos,
}: FilterBarProps) {
  const hasFilters =
    Boolean(search.trim()) ||
    selectedTopic !== "all" ||
    selectedChannel !== "all";

  return (
    <div className="space-y-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search summaries, keywords, tools, or models (e.g. MCP, Claude, Cursor)..."
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 pl-9 pr-9 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/50 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Channel Dropdown */}
        <select
          value={selectedChannel}
          onChange={(e) => onChannelChange(e.target.value)}
          aria-label="Filter by channel"
          className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-200 focus:border-emerald-500/50 focus:outline-none sm:w-56"
        >
          <option value="all">All channels ({channels.length})</option>
          {channels.map((ch) => (
            <option key={ch.channel_id} value={ch.channel_id}>
              {ch.name}
            </option>
          ))}
        </select>
      </div>

      {/* Topic Pills + Result Count */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onTopicChange("all")}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              selectedTopic === "all"
                ? "bg-emerald-500 text-zinc-950"
                : "border border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
            }`}
          >
            All ({totalVideos})
          </button>
          {TOPIC_TAGS.map((tag) => {
            const count = topicCounts[tag] || 0;
            const active = selectedTopic === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => onTopicChange(active ? "all" : tag)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-emerald-500 text-zinc-950"
                    : "border border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                }`}
              >
                {tag}
                <span className="ml-1 opacity-70">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-zinc-500">
          <span className="font-mono">
            Showing {totalFiltered} of {totalVideos}
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                onSearchChange("");
                onTopicChange("all");
                onChannelChange("all");
              }}
              className="text-emerald-400 hover:underline"
            >
              Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
