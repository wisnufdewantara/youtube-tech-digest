"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Plus,
  Radio,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { Channel } from "@/lib/types";

interface VerifiedRecommendation {
  channel_id: string;
  name: string;
  handle: string;
  category: string;
  reason: string;
}

interface ChannelManagerModalProps {
  open: boolean;
  onClose: () => void;
  channels: Channel[];
  onChannelsChange: (channels: Channel[]) => void;
}

const QUICK_TOPICS = [
  "AI Agents",
  "MCP Servers",
  "AI Coding Tools",
  "Python & Data",
  "Web Development",
  "DevOps & Cloud",
];

export function ChannelManagerModal({
  open,
  onClose,
  channels,
  onChannelsChange,
}: ChannelManagerModalProps) {
  const [mode, setMode] = useState<"recommend" | "manual">("recommend");

  // Manual add state
  const [input, setInput] = useState("");
  const [category, setCategory] = useState("AI & Dev Tooling");
  const [submitting, setSubmitting] = useState(false);

  // AI recommend state
  const [keyword, setKeyword] = useState("");
  const [searching, setSearching] = useState(false);
  const [recommendations, setRecommendations] = useState<
    VerifiedRecommendation[]
  >([]);
  const [addingChannelId, setAddingChannelId] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  // List actions + feedback
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!open) return null;

  const trackedIds = new Set(channels.map((c) => c.channel_id));

  async function addChannelByInput(
    channelInput: string,
    channelCategory: string
  ) {
    const res = await fetch("/api/channels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input: channelInput, category: channelCategory }),
    });
    const data = (await res.json()) as { channel?: Channel; error?: string };
    if (!res.ok || !data.channel) {
      throw new Error(data.error || "Could not add channel.");
    }
    const exists = channels.some((c) => c.id === data.channel!.id);
    const updated = exists
      ? channels.map((c) => (c.id === data.channel!.id ? data.channel! : c))
      : [...channels, data.channel!];
    onChannelsChange(updated);
    return data.channel;
  }

  async function handleManualAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const added = await addChannelByInput(input, category);
      setInput("");
      setSuccess(
        `Added "${added.name}" — new videos will be fetched automatically on the next scheduled run.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add channel.");
    } finally {
      setSubmitting(false);
    }
  }

  async function runRecommend(topicToSearch: string) {
    const clean = topicToSearch.trim();
    if (!clean) return;
    setKeyword(clean);
    setSearching(true);
    setHasSearched(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/channels/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword: clean }),
      });
      const data = (await res.json()) as {
        recommendations?: VerifiedRecommendation[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(
          data.error || "Could not get AI channel recommendations."
        );
      }
      setRecommendations(data.recommendations ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to search channel recommendations."
      );
      setRecommendations([]);
    } finally {
      setSearching(false);
    }
  }

  async function handleAddRecommended(rec: VerifiedRecommendation) {
    setAddingChannelId(rec.channel_id);
    setError(null);
    setSuccess(null);

    try {
      const added = await addChannelByInput(rec.channel_id, rec.category);
      setSuccess(
        `Added "${added.name}" to your tracked channels! New videos will appear automatically.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add channel.");
    } finally {
      setAddingChannelId(null);
    }
  }

  async function handleToggle(ch: Channel) {
    setBusyId(ch.id);
    setError(null);
    try {
      const res = await fetch("/api/channels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ch.id, is_active: !ch.is_active }),
      });
      const data = (await res.json()) as { channel?: Channel; error?: string };
      if (!res.ok || !data.channel) {
        throw new Error(data.error || "Failed to update channel.");
      }
      onChannelsChange(
        channels.map((c) => (c.id === ch.id ? data.channel! : c))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update channel.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(ch: Channel) {
    setBusyId(ch.id);
    setError(null);
    try {
      const res = await fetch(`/api/channels?id=${encodeURIComponent(ch.id)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to remove channel.");
      onChannelsChange(channels.filter((c) => c.id !== ch.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove channel.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1F1F]/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manage YouTube channels"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden border-2 border-[#0078D7] bg-white">
        {/* Solid Metro Modal Header */}
        <div className="flex items-center justify-between bg-[#0078D7] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center bg-[#D13438] text-white">
              <Radio className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold">
                Tracked YouTube Channels ({channels.length})
              </h2>
              <p className="text-xs text-[#E6E6E6]">
                Discover channels by topic with AI, or paste any channel URL manually.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close channel manager"
            className="border border-white/40 bg-[#008272] p-2 text-white hover:border-[#D13438] hover:bg-[#D13438]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 2 Clear Metro Mode Tabs */}
        <div className="grid grid-cols-2 border-b-2 border-[#0078D7] bg-[#F4F4F4]">
          <button
            type="button"
            onClick={() => {
              setMode("recommend");
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 px-4 py-3.5 text-sm font-bold transition sm:text-base ${
              mode === "recommend"
                ? "bg-[#D13438] text-white"
                : "bg-[#F4F4F4] text-[#0078D7] hover:bg-[#E6E6E6]"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            AI Recommend by Topic
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("manual");
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 border-l border-[#D4D4D4] px-4 py-3.5 text-sm font-bold transition sm:text-base ${
              mode === "manual"
                ? "bg-[#0078D7] text-white"
                : "bg-[#F4F4F4] text-[#0078D7] hover:bg-[#E6E6E6]"
            }`}
          >
            <Plus className="h-4 w-4" />
            Add Manually (URL / @handle)
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto">
          {/* Mode 1: AI Recommend by Keyword */}
          {mode === "recommend" ? (
            <div className="space-y-4 border-b-2 border-[#D4D4D4] bg-[#F4F4F4] p-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runRecommend(keyword);
                }}
                className="space-y-2.5"
              >
                <label
                  htmlFor="recommend-topic-input"
                  className="block text-sm font-bold text-[#1F1F1F]"
                >
                  What topic do you want to follow? (AI finds &amp; verifies real YouTube channels)
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="recommend-topic-input"
                    type="text"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    placeholder="e.g. MCP servers, AI agents, Python tutorials, Rust..."
                    className="flex-1 border-2 border-[#A3A3A3] bg-white px-4 py-2.5 text-base text-[#1F1F1F] placeholder:text-[#666666] focus:border-[#0078D7] focus:outline-none"
                    required
                  />
                  <button
                    type="submit"
                    disabled={searching}
                    className="inline-flex items-center justify-center gap-2 bg-[#0078D7] px-5 py-2.5 text-base font-bold text-white transition hover:bg-[#D13438] disabled:opacity-60"
                  >
                    {searching ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        Searching...
                      </>
                    ) : (
                      <>
                        <Search className="h-5 w-5" />
                        Find Channels
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Quick Topic Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs font-bold text-[#4A4A4A]">
                  Quick ideas:
                </span>
                {QUICK_TOPICS.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    disabled={searching}
                    onClick={() => runRecommend(topic)}
                    className="border border-[#A3A3A3] bg-white px-2.5 py-1 text-xs font-bold text-[#0078D7] transition hover:border-[#0078D7] hover:bg-[#0078D7] hover:text-white disabled:opacity-50"
                  >
                    {topic}
                  </button>
                ))}
              </div>

              {/* Verified AI Recommendations List */}
              {searching && (
                <div className="flex items-center gap-3 border border-[#D4D4D4] bg-white px-4 py-4 text-sm font-semibold text-[#0078D7]">
                  <Loader2 className="h-5 w-5 animate-spin text-[#D13438]" />
                  Asking AI for channels &amp; verifying live YouTube RSS feeds...
                </div>
              )}

              {!searching && recommendations.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#166534]">
                    Verified YouTube Channels ({recommendations.length} found)
                  </p>
                  {recommendations.map((rec) => {
                    const alreadyAdded = trackedIds.has(rec.channel_id);
                    const isAdding = addingChannelId === rec.channel_id;
                    return (
                      <div
                        key={rec.channel_id}
                        className="flex flex-wrap items-center justify-between gap-3 border border-[#D4D4D4] border-l-4 border-l-[#D13438] bg-white px-4 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-bold text-[#1F1F1F]">
                              {rec.name}
                            </span>
                            <span className="font-mono text-xs font-semibold text-[#005A9E]">
                              {rec.handle}
                            </span>
                            <span className="inline-flex items-center gap-1 bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-bold text-[#166534]">
                              <CheckCircle2 className="h-3 w-3" />
                              RSS Verified
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-[#4A4A4A]">
                            {rec.reason}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={alreadyAdded || isAdding}
                          onClick={() => handleAddRecommended(rec)}
                          className={`inline-flex shrink-0 items-center gap-1.5 px-4 py-2 text-sm font-bold transition ${
                            alreadyAdded
                              ? "border border-[#107C10] bg-[#F0FDF4] text-[#166534]"
                              : "bg-[#D13438] text-white hover:bg-[#A4262C] disabled:opacity-60"
                          }`}
                        >
                          {isAdding ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : alreadyAdded ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            <Plus className="h-4 w-4" />
                          )}
                          {alreadyAdded ? "Added" : "Add Channel"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {!searching && hasSearched && recommendations.length === 0 && !error && (
                <p className="border border-[#D4D4D4] bg-white px-4 py-3 text-sm font-medium text-[#4A4A4A]">
                  No new verified channels found for &quot;{keyword}&quot;. Try a broader topic or switch to Add Manually.
                </p>
              )}
            </div>
          ) : (
            /* Mode 2: Manual Add */
            <form
              onSubmit={handleManualAdd}
              className="space-y-3 border-b-2 border-[#D4D4D4] bg-[#F4F4F4] p-5"
            >
              <label
                htmlFor="add-channel-input"
                className="block text-sm font-bold text-[#1F1F1F]"
              >
                Paste a YouTube Channel URL, @handle, or UC... ID
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="add-channel-input"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="e.g. @Fireship, https://youtube.com/@t3dotgg, or UC..."
                  className="flex-1 border-2 border-[#A3A3A3] bg-white px-4 py-2.5 text-base text-[#1F1F1F] placeholder:text-[#666666] focus:border-[#0078D7] focus:outline-none"
                  required
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 bg-[#D13438] px-5 py-2.5 text-base font-bold text-white transition hover:bg-[#A4262C] disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <Plus className="h-5 w-5" />
                  )}
                  Add Channel
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#4A4A4A]">
                <span>Category label (optional):</span>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Category"
                  className="w-48 border border-[#A3A3A3] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1F1F1F] focus:border-[#0078D7] focus:outline-none"
                />
              </div>
            </form>
          )}

          {/* Feedback Notices */}
          {(error || success) && (
            <div className="px-5 pt-4">
              {error && (
                <p className="border-l-4 border-[#C81E1E] bg-[#FEF2F2] px-3.5 py-2.5 text-sm font-semibold text-[#991B1B]">
                  {error}
                </p>
              )}
              {success && (
                <p className="border-l-4 border-[#107C10] bg-[#F0FDF4] px-3.5 py-2.5 text-sm font-semibold text-[#166534]">
                  {success}
                </p>
              )}
            </div>
          )}

          {/* Existing Tracked Channels List */}
          <div className="p-5">
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-[#4A4A4A]">
              Currently Tracked Channels ({channels.length})
            </h3>
            {channels.length === 0 ? (
              <p className="py-6 text-center text-base text-[#4A4A4A]">
                No channels tracked yet. Use AI Recommend or Add Manually above.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {channels.map((ch) => (
                  <li
                    key={ch.id}
                    className="flex flex-wrap items-center justify-between gap-3 border border-[#D4D4D4] border-l-4 border-l-[#0078D7] bg-[#F4F4F4] px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 shrink-0 ${
                            ch.is_active ? "bg-[#107C10]" : "bg-[#94A3B8]"
                          }`}
                        />
                        <span className="truncate text-base font-bold text-[#1F1F1F]">
                          {ch.name}
                        </span>
                        {ch.handle && (
                          <span className="font-mono text-xs font-semibold text-[#005A9E]">
                            {ch.handle}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate font-mono text-xs text-[#4A4A4A]">
                        {ch.channel_id} · {ch.category}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === ch.id}
                        onClick={() => handleToggle(ch)}
                        className={`border-2 px-3 py-1.5 text-xs font-bold uppercase tracking-wide transition ${
                          ch.is_active
                            ? "border-[#107C10] bg-[#F0FDF4] text-[#166534] hover:bg-[#107C10] hover:text-white"
                            : "border-[#A3A3A3] bg-white text-[#4A4A4A] hover:border-[#0078D7]"
                        }`}
                      >
                        {ch.is_active ? "Active" : "Paused"}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === ch.id}
                        onClick={() => handleDelete(ch)}
                        aria-label={`Remove ${ch.name}`}
                        className="inline-flex items-center gap-1 border-2 border-[#C81E1E] bg-white px-2.5 py-1.5 text-xs font-bold text-[#C81E1E] transition hover:bg-[#C81E1E] hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
