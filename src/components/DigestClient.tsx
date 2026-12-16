"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  Link2,
  Loader2,
  Radio,
  RefreshCw,
  Sparkles,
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

  // Inline Paste-a-URL state (always visible inside the top Metro Tile)
  const [inlineUrl, setInlineUrl] = useState("");
  const [inlineLoading, setInlineLoading] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);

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

  async function handleInlineSummarize(e: React.FormEvent) {
    e.preventDefault();
    if (!inlineUrl.trim()) return;
    setInlineLoading(true);
    setInlineError(null);
    setInlineNotice(null);

    try {
      const res = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: inlineUrl }),
      });
      const data = (await res.json()) as {
        video?: VideoDigest;
        cached?: boolean;
        error?: string;
      };
      if (!res.ok || !data.video) {
        throw new Error(data.error || "Could not summarize that YouTube video.");
      }
      handleVideoSummarized(data.video);
      setInlineUrl("");
      setInlineNotice(
        data.cached
          ? `Found "${data.video.title}" in cache — shown at top of feed.`
          : `Summarized "${data.video.title}" and added to the feed below!`
      );
    } catch (err) {
      setInlineError(
        err instanceof Error ? err.message : "Failed to summarize video."
      );
    } finally {
      setInlineLoading(false);
    }
  }

  const activeChannelsCount = channels.filter((c) => c.is_active).length;

  return (
    <div className="min-h-screen bg-[#F2F5F9] text-[#0C1A2E]">
      {/* Authentic Flat Metro Top Bar (Deep Navy #0C1A2E) */}
      <header className="border-b-4 border-[#F28E1E] bg-[#0C1A2E] text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center bg-[#F28E1E] text-white">
              <Terminal className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                YouTube Tech Digest
              </h1>
              <p className="text-xs font-medium text-[#E1EBF5] sm:text-sm">
                Clear, easy-to-read AI summaries of the latest developer &amp; AI videos
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={refreshFromServer}
            disabled={refreshing}
            className="inline-flex items-center gap-2 border-2 border-white/70 bg-[#133863] px-4 py-2 text-sm font-bold text-white transition hover:border-[#F28E1E] hover:bg-[#F28E1E] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
            {refreshing ? "Refreshing..." : "Refresh Feed"}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* BIG, UNMISTAKABLE METRO ACTION TILES (Senior-Friendly: Paste URL + Manage Channels right up front!) */}
        <section
          aria-label="Quick Actions"
          className="grid grid-cols-1 gap-4 lg:grid-cols-12"
        >
          {/* Tile 1: Inline Paste a YouTube URL (Wide Deep Navy Metro Tile) */}
          <div className="flex flex-col justify-between border-t-4 border-[#F28E1E] bg-[#133863] p-5 text-white sm:p-6 lg:col-span-7">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center bg-[#F28E1E] text-white">
                  <Link2 className="h-5 w-5" />
                </span>
                <h2 className="text-lg font-bold sm:text-xl">
                  Summarize Any YouTube Video
                </h2>
              </div>
              <p className="text-sm text-[#E1EBF5]">
                Have a YouTube link you want summarized? Paste it below and click{" "}
                <strong>Summarize Now</strong>.
              </p>
            </div>

            <form
              onSubmit={handleInlineSummarize}
              className="mt-4 flex flex-col gap-2.5 sm:flex-row"
            >
              <input
                type="text"
                value={inlineUrl}
                onChange={(e) => setInlineUrl(e.target.value)}
                placeholder="Paste YouTube link here (e.g. https://youtube.com/watch?v=...)"
                aria-label="YouTube video URL"
                className="flex-1 border-2 border-white bg-white px-4 py-3 text-base text-[#0C1A2E] placeholder:text-[#5B7290] focus:border-[#F28E1E] focus:outline-none"
                required
              />
              <button
                type="submit"
                disabled={inlineLoading}
                className="inline-flex items-center justify-center gap-2 bg-[#F28E1E] px-5 py-3 text-base font-bold text-white transition hover:bg-[#E57E10] disabled:opacity-60"
              >
                {inlineLoading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Working...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-5 w-5" />
                    Summarize Now
                  </>
                )}
              </button>
            </form>

            {inlineError && (
              <p className="mt-3 border-l-4 border-[#FCA5A5] bg-[#7F1D1D] px-3.5 py-2 text-sm font-medium text-white">
                {inlineError}
              </p>
            )}
            {inlineNotice && (
              <p className="mt-3 border-l-4 border-[#86EFAC] bg-[#14532D] px-3.5 py-2 text-sm font-medium text-white">
                {inlineNotice}
              </p>
            )}
          </div>

          {/* Tile 2: Manage Tracked Channels (Mid Navy Metro Live Tile) */}
          <div className="flex flex-col justify-between border-t-4 border-[#3B74B5] bg-[#1A4278] p-5 text-white sm:p-6 lg:col-span-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center bg-[#285B94] text-white">
                    <Radio className="h-5 w-5" />
                  </span>
                  <h2 className="text-lg font-bold sm:text-xl">
                    Tracked Channels
                  </h2>
                </div>
                <p className="text-sm text-[#E1EBF5]">
                  Automatically checks these channels every 2 hours. Add or remove
                  channels anytime — no coding needed.
                </p>
              </div>
              <div className="shrink-0 bg-[#133863] px-4 py-2 text-center">
                <div className="text-3xl font-bold leading-none text-[#F28E1E]">
                  {activeChannelsCount}
                </div>
                <div className="mt-1 text-[11px] font-bold uppercase tracking-wider text-[#E1EBF5]">
                  Active
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[#E1EBF5]">
                {videos.length} total summaries saved
              </span>
              <button
                type="button"
                onClick={() => setChannelsOpen(true)}
                className="inline-flex items-center gap-2 bg-white px-5 py-3 text-base font-bold text-[#133863] transition hover:bg-[#F28E1E] hover:text-white"
              >
                Manage Channel List
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        </section>

        {/* Pipeline Health & Graceful Failure Status */}
        <StatusBanner
          latestRun={latestRun}
          dbConfigured={initialData.dbConfigured}
          dbError={dbError}
          activeChannelsCount={activeChannelsCount}
          totalVideosCount={videos.length}
        />

        {/* Daily Digest ("What Happened Today") */}
        <DailyDigestCard
          dailyDigest={dailyDigest}
          hasVideos={videos.length > 0}
          onRefresh={handleRefreshDailyDigest}
          onSelectTool={(tool) => setSearch(tool)}
        />

        {/* Search, Topic Filter, Channel Filter & Collective Top Tools */}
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
          <div className="flex flex-col items-center justify-center border-2 border-dashed border-[#9FB3CC] bg-white px-6 py-16 text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center bg-[#133863] text-white">
              <Tv className="h-7 w-7" />
            </div>
            <h3 className="text-xl font-bold text-[#0C1A2E]">
              {videos.length === 0
                ? "No summaries yet"
                : "No videos match your current filters"}
            </h3>
            <p className="mt-2 max-w-md text-base text-[#2B4263]">
              {videos.length === 0
                ? "Paste a YouTube link in the box above, or wait for the automatic 2-hour fetch to collect new videos."
                : "Try clearing your search keyword or switching to another topic or channel."}
            </p>
            {videos.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedTopic("all");
                  setSelectedChannel("all");
                }}
                className="mt-5 bg-[#133863] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#F28E1E]"
              >
                Show All Videos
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

      <footer className="mt-12 border-t-4 border-[#133863] bg-[#0C1A2E] py-6 text-center text-sm font-medium text-[#E1EBF5]">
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
