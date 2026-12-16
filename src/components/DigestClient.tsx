"use client";

import { useMemo, useState } from "react";
import {
  Link2,
  Radio,
  RefreshCw,
  Terminal,
  Tv,
} from "lucide-react";
import type {
  Channel,
  DailyDigest,
  DigestPayload,
  FetchRun,
  VideoDigest,
} from "@/lib/types";
import { StatusBanner } from "./StatusBanner";
import { DailyDigestCard } from "./DailyDigestCard";
import { FilterBar } from "./FilterBar";
import { VideoCard } from "./VideoCard";
import { ChannelManagerModal } from "./ChannelManagerModal";
import { SummarizeUrlModal } from "./SummarizeUrlModal";

interface DigestClientProps {
  initialData: DigestPayload;
}

export function DigestClient({ initialData }: DigestClientProps) {
  const [videos, setVideos] = useState<VideoDigest[]>(initialData.videos);
  const [channels, setChannels] = useState<Channel[]>(initialData.channels);
  const [latestRun, setLatestRun] = useState<FetchRun | null>(
    initialData.latestRun
  );
  const [dailyDigest, setDailyDigest] = useState<DailyDigest | null>(
    initialData.dailyDigest
  );
  const [dbError, setDbError] = useState<string | null>(initialData.dbError);

  const [search, setSearch] = useState("");
  const [selectedTopic, setSelectedTopic] = useState("all");
  const [selectedChannel, setSelectedChannel] = useState("all");

  const [channelsOpen, setChannelsOpen] = useState(false);
  const [summarizeOpen, setSummarizeOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const topicCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const v of videos) {
      counts[v.topic_tag] = (counts[v.topic_tag] || 0) + 1;
    }
    return counts;
  }, [videos]);

  const topTools = useMemo(() => {
    const map = new Map<string, { name: string; count: number }>();
    for (const v of videos) {
      const seenInVideo = new Set<string>();
      for (const rawTool of v.tools_mentioned || []) {
        const name = rawTool.trim();
        const key = name.toLowerCase();
        if (!key || seenInVideo.has(key)) continue;
        seenInVideo.add(key);
        const existing = map.get(key);
        if (existing) existing.count += 1;
        else map.set(key, { name, count: 1 });
      }
    }
    return [...map.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 10);
  }, [videos]);

  const filteredVideos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return videos.filter((v) => {
      if (selectedTopic !== "all" && v.topic_tag !== selectedTopic) return false;
      if (selectedChannel !== "all" && v.channel_id !== selectedChannel)
        return false;
      if (!q) return true;

      const haystack = [
        v.title,
        v.channel_name,
        v.tldr || "",
        v.topic_tag,
        ...(v.key_points || []),
        ...(v.tools_mentioned || []),
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [videos, search, selectedTopic, selectedChannel]);

  async function refreshFromServer() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/digest", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as DigestPayload;
        setVideos(data.videos);
        setChannels(data.channels);
        setLatestRun(data.latestRun);
        setDailyDigest(data.dailyDigest);
        setDbError(data.dbError);
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function handleRefreshDailyDigest() {
    const res = await fetch("/api/daily-digest", { method: "POST" });
    const data = (await res.json()) as {
      dailyDigest?: DailyDigest;
      error?: string;
    };
    if (!res.ok || !data.dailyDigest) {
      throw new Error(data.error || "Could not generate daily digest.");
    }
    setDailyDigest(data.dailyDigest);
  }

  function handleVideoSummarized(video: VideoDigest) {
    setVideos((prev) => {
      const filtered = prev.filter((v) => v.video_id !== video.video_id);
      return [video, ...filtered].sort(
        (a, b) =>
          new Date(b.published_at).getTime() -
          new Date(a.published_at).getTime()
      );
    });
  }

  const activeChannelsCount = channels.filter((c) => c.is_active).length;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
              <Terminal className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-zinc-100 sm:text-lg">
                YouTube Tech Digest
              </h1>
              <p className="text-[11px] text-zinc-400">
                AI models, coding tools, MCP & dev tooling — scannable in seconds
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={refreshFromServer}
              disabled={refreshing}
              title="Reload latest summaries from Supabase"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => setChannelsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800"
            >
              <Radio className="h-3.5 w-3.5 text-emerald-400" />
              Channels
              <span className="rounded-md bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                {activeChannelsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSummarizeOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              <Link2 className="h-3.5 w-3.5" />
              Paste a URL
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        <StatusBanner
          latestRun={latestRun}
          dbConfigured={initialData.dbConfigured}
          dbError={dbError}
          activeChannelsCount={activeChannelsCount}
          totalVideosCount={videos.length}
        />

        <DailyDigestCard
          dailyDigest={dailyDigest}
          hasVideos={videos.length > 0}
          onRefresh={handleRefreshDailyDigest}
          onSelectTool={(tool) => setSearch(tool)}
        />

        <FilterBar
          search={search}
          onSearchChange={setSearch}
          selectedTopic={selectedTopic}
          onTopicChange={setSelectedTopic}
          selectedChannel={selectedChannel}
          onChannelChange={setSelectedChannel}
          channels={channels}
          topicCounts={topicCounts}
          topTools={topTools}
          totalFiltered={filteredVideos.length}
          totalVideos={videos.length}
        />

        {/* Video Digest Feed */}
        {filteredVideos.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 px-6 py-16 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900 text-zinc-500">
              <Tv className="h-6 w-6" />
            </div>
            <h3 className="text-base font-semibold text-zinc-200">
              {videos.length === 0
                ? "No summaries yet"
                : "No videos match your current filters"}
            </h3>
            <p className="mt-1 max-w-md text-sm text-zinc-400">
              {videos.length === 0
                ? "Once the automated n8n workflow runs (every 2 hours) or you paste a YouTube URL above, summaries will appear here newest first."
                : "Try clearing your search keyword or switching to another topic tag or channel."}
            </p>
            {videos.length === 0 ? (
              <button
                type="button"
                onClick={() => setSummarizeOpen(true)}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
              >
                <Link2 className="h-3.5 w-3.5" />
                Summarize Your First Video
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedTopic("all");
                  setSelectedChannel("all");
                }}
                className="mt-4 rounded-xl border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-900"
              >
                Clear All Filters
              </button>
            )}
          </div>
        ) : (
          <section aria-label="Video summaries" className="space-y-4">
            {filteredVideos.map((video) => (
              <VideoCard
                key={video.id || video.video_id}
                video={video}
                onSelectTool={(tool) => setSearch(tool)}
                onSelectTopic={(topic) => setSelectedTopic(topic)}
                onSelectChannel={(channelId) => setSelectedChannel(channelId)}
              />
            ))}
          </section>
        )}
      </main>

      <footer className="mt-12 border-t border-zinc-900 py-6 text-center text-xs text-zinc-500">
        <div className="mx-auto max-w-6xl px-4">
          YouTube Tech Digest · Automated via n8n + YouTube RSS + OpenRouter Free Tier + Supabase + Next.js
        </div>
      </footer>

      <ChannelManagerModal
        open={channelsOpen}
        onClose={() => setChannelsOpen(false)}
        channels={channels}
        onChannelsChange={setChannels}
      />

      <SummarizeUrlModal
        open={summarizeOpen}
        onClose={() => setSummarizeOpen(false)}
        onVideoSummarized={handleVideoSummarized}
      />
    </div>
  );
}
