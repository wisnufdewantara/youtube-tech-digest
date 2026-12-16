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
        `Added "${data.channel.name}" — new videos will be fetched automatically on the next scheduled run.`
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1A2E]/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Manage YouTube channels"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden border-2 border-[#133863] bg-white">
        {/* Solid Metro Modal Header */}
        <div className="flex items-center justify-between bg-[#133863] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center bg-[#F28E1E] text-white">
              <Radio className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold">
                Tracked YouTube Channels ({channels.length})
              </h2>
              <p className="text-xs text-[#E1EBF5]">
                Add, pause, or remove channels anytime — no code changes required.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close channel manager"
            className="border border-white/40 bg-[#1A4278] p-2 text-white hover:bg-[#F28E1E] hover:border-[#F28E1E]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Add Channel Form */}
        <form
          onSubmit={handleAdd}
          className="space-y-3 border-b-2 border-[#CFD9E6] bg-[#F2F5F9] p-5"
        >
          <label
            htmlFor="add-channel-input"
            className="block text-sm font-bold text-[#0C1A2E]"
          >
            Add a New YouTube Channel
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="add-channel-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Paste @handle, channel URL, or UC... ID"
              className="flex-1 border-2 border-[#9FB3CC] bg-white px-4 py-2.5 text-base text-[#0C1A2E] placeholder:text-[#5B7290] focus:border-[#133863] focus:outline-none"
              required
            />
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 bg-[#F28E1E] px-5 py-2.5 text-base font-bold text-white transition hover:bg-[#D97706] disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Plus className="h-5 w-5" />
              )}
              Add Channel
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#2B4263]">
            <span>Example: @Fireship, https://youtube.com/@t3dotgg, or UC...</span>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category"
              className="w-44 border border-[#9FB3CC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0C1A2E] focus:border-[#133863] focus:outline-none"
            />
          </div>

          {error && (
            <p className="border-l-4 border-[#C81E1E] bg-[#FEF2F2] px-3.5 py-2.5 text-sm font-semibold text-[#991B1B]">
              {error}
            </p>
          )}
          {success && (
            <p className="border-l-4 border-[#15803D] bg-[#F0FDF4] px-3.5 py-2.5 text-sm font-semibold text-[#166534]">
              {success}
            </p>
          )}
        </form>

        {/* Channel List */}
        <div className="flex-1 overflow-y-auto p-5">
          {channels.length === 0 ? (
            <p className="py-8 text-center text-base text-[#2B4263]">
              No channels tracked yet. Add at least 5 AI or tech channels above.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {channels.map((ch) => (
                <li
                  key={ch.id}
                  className="flex flex-wrap items-center justify-between gap-3 border border-[#CFD9E6] border-l-4 border-l-[#133863] bg-[#F2F5F9] px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 ${
                          ch.is_active ? "bg-[#15803D]" : "bg-[#94A3B8]"
                        }`}
                      />
                      <span className="truncate text-base font-bold text-[#0C1A2E]">
                        {ch.name}
                      </span>
                      {ch.handle && (
                        <span className="font-mono text-xs font-semibold text-[#285B94]">
                          {ch.handle}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate font-mono text-xs text-[#2B4263]">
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
                          ? "border-[#15803D] bg-[#F0FDF4] text-[#166534] hover:bg-[#15803D] hover:text-white"
                          : "border-[#9FB3CC] bg-white text-[#2B4263] hover:border-[#133863]"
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
  );
}
