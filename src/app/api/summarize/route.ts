import { NextRequest, NextResponse } from "next/server";
import { getAdminSupabase, getPublicSupabase } from "@/lib/supabase";
import { extractVideoId, fetchVideoContent } from "@/lib/youtube";
import { summarizeVideoContent } from "@/lib/openrouter";
import type { VideoDigest } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { url?: string };
    const rawUrl = body.url?.trim() || "";
    const videoId = extractVideoId(rawUrl);

    if (!videoId) {
      return NextResponse.json(
        {
          error:
            "Please paste a valid YouTube video URL (youtube.com/watch?v=..., youtu.be/..., or 11-character video ID).",
        },
        { status: 400 }
      );
    }

    // 1. Check Supabase cache first so we never summarize the same video twice
    const reader = getPublicSupabase();
    if (reader) {
      const { data: existing } = await reader
        .from("videos")
        .select("*")
        .eq("video_id", videoId)
        .neq("status", "failed")
        .maybeSingle();

      if (existing) {
        return NextResponse.json({
          video: existing as VideoDigest,
          cached: true,
          via: "supabase_cache",
        });
      }
    }

    let summarizedRecord: Partial<VideoDigest> | null = null;
    let via = "direct_openrouter";

    // 2. Prefer n8n On-Demand Webhook if configured
    const n8nWebhookUrl = process.env.N8N_SUMMARIZE_WEBHOOK_URL?.trim();
    const n8nSecret = process.env.N8N_WEBHOOK_SECRET?.trim();

    if (n8nWebhookUrl) {
      try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (n8nSecret) headers["X-Webhook-Secret"] = n8nSecret;

        const n8nRes = await fetch(n8nWebhookUrl, {
          method: "POST",
          headers,
          body: JSON.stringify({ url: rawUrl, videoId }),
          signal: AbortSignal.timeout(48000),
        });

        if (n8nRes.ok) {
          const payload = (await n8nRes.json()) as {
            ok?: boolean;
            video?: Partial<VideoDigest>;
          };
          if (payload.ok && payload.video) {
            summarizedRecord = payload.video;
            via = "n8n_webhook";
          }
        }
      } catch {
        // Fall back gracefully to direct server-side pipeline if OpenRouter key is present
      }
    }

    // 3. Direct server-side fallback (useful for local dev or if n8n webhook is unreachable)
    if (!summarizedRecord) {
      const content = await fetchVideoContent(videoId);
      const summary = await summarizeVideoContent(content);
      summarizedRecord = {
        video_id: content.video_id,
        channel_id: content.channel_id,
        channel_name: content.channel_name,
        title: content.title,
        url: content.url,
        thumbnail_url: content.thumbnail_url,
        published_at: content.published_at,
        description: content.description,
        tldr: summary.tldr,
        key_points: summary.key_points,
        tools_mentioned: summary.tools_mentioned,
        topic_tag: summary.topic_tag,
        content_source: content.content_source,
        status:
          content.content_source === "transcript"
            ? "summarized"
            : "fallback_summarized",
        model_used: summary.model_used,
        error_message: content.transcript_note,
        is_on_demand: true,
      };
    }

    // 4. Persist to Supabase so it appears in the digest and is cached for everyone
    const admin = getAdminSupabase();
    if (admin) {
      const { data: saved, error: saveError } = await admin
        .from("videos")
        .upsert(summarizedRecord, { onConflict: "video_id" })
        .select()
        .single();

      if (!saveError && saved) {
        return NextResponse.json({
          video: saved as VideoDigest,
          cached: false,
          via,
        });
      }
    }

    return NextResponse.json({
      video: {
        id: videoId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...summarizedRecord,
      },
      cached: false,
      via,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to summarize YouTube video. Free-tier LLM may be rate-limited—please retry in a moment.",
      },
      { status: 500 }
    );
  }
}
