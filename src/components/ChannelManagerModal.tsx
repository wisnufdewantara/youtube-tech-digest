"use client";

import { useState } from "react";
import { Loader2, Plus, Radio, Trash2, X } from "lucide-react";
import type { Channel } from "@/lib/types";

interface ChannelManagerModalProps {
  open: boolean;
  onClose: () => void;
  channels: Channel[];
  onChannelsChange: (channels: Channel[]) => void;
}

export function ChannelManagerModal({
  open,
  onClose,
  channels,
  onChannelsChange,
}: ChannelManagerModalProps) {
  const [input, setInput] = useState("");
  const [category, setCategory] = useState("AI & Dev Tooling");
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!open) return null;

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input, category }),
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
      setInput("");
      setSuccess(
        `Added "${data.channel.name}" — n8n will automatically fetch its videos on the next scheduled run.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add channel.");
    } finally {
      setSubmitting(false);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Manage YouTube channels"
    >
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Radio className="h-4 w-4 text-emerald-400" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Tracked YouTube Channels ({channels.length})
              </h2>
              <p className="text-xs text-zinc-400">
                Add or remove channels live — no code changes or redeploys needed.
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

        <form
          onSubmit={handleAdd}
          className="space-y-3 border-b border-zinc-800 bg-zinc-900/40 p-5"
        >
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Paste @handle, channel URL, or UC... ID"
              className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/50 focus:outline-none"
              required
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Add Channel
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
            <span>Example: @Fireship, https://youtube.com/@t3dotgg, or UC...</span>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category"
              className="w-40 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-300 focus:border-emerald-500/50 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}
          {success && (
            <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
              {success}
            </p>
          )}
        </form>

        <div className="flex-1 overflow-y-auto p-5">
          {channels.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              No channels tracked yet. Add at least 5 AI or developer channels above.
            </p>
          ) : (
            <ul className="space-y-2">
              {channels.map((ch) => (
                <li
                  key={ch.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/50 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          ch.is_active ? "bg-emerald-400" : "bg-zinc-600"
                        }`}
                      />
                      <span className="truncate text-sm font-medium text-zinc-100">
                        {ch.name}
                      </span>
                      {ch.handle && (
                        <span className="font-mono text-xs text-zinc-500">
                          {ch.handle}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-500">
                      {ch.channel_id} · {ch.category}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === ch.id}
                      onClick={() => handleToggle(ch)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        ch.is_active
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                          : "border-zinc-700 bg-zinc-800 text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {ch.is_active ? "Active" : "Paused"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === ch.id}
                      onClick={() => handleDelete(ch)}
                      aria-label={`Remove ${ch.name}`}
                      className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
