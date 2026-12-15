import { NextResponse } from "next/server";
import { getAdminSupabase, getPublicSupabase } from "@/lib/supabase";
import { generateDailyDigestSummary } from "@/lib/openrouter";
import type { VideoDigest } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 45;

export async function POST() {
  const reader = getPublicSupabase();
  const admin = getAdminSupabase();

  if (!reader || !admin) {
    return NextResponse.json(
      { error: "Supabase credentials are not configured." },
      { status: 503 }
    );
  }

  try {
    const since = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
    let { data: recentVideos } = await reader
      .from("videos")
      .select("*")
      .neq("status", "failed")
      .gte("published_at", since)
      .order("published_at", { ascending: false })
      .limit(12);

    // If fewer than 2 videos in the last 48h, synthesize the latest 8 summarized videos
    if (!recentVideos || recentVideos.length < 2) {
      const fallbackRes = await reader
        .from("videos")
        .select("*")
        .neq("status", "failed")
        .order("published_at", { ascending: false })
        .limit(8);
      recentVideos = fallbackRes.data ?? [];
    }

    if (!recentVideos || recentVideos.length === 0) {
      return NextResponse.json(
        { error: "No summarized videos available yet to generate a daily digest." },
        { status: 400 }
      );
    }

    const digest = await generateDailyDigestSummary(
      recentVideos as VideoDigest[]
    );
    const today = new Date().toISOString().slice(0, 10);

    const { data: saved, error } = await admin
      .from("daily_digests")
      .upsert(
        {
          digest_date: today,
          headline: digest.headline,
          summary: digest.summary,
          highlights: digest.highlights,
          top_tools: digest.top_tools,
          video_count: recentVideos.length,
          model_used: digest.model_used,
        },
        { onConflict: "digest_date" }
      )
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ dailyDigest: saved });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate daily digest.",
      },
      { status: 500 }
    );
  }
}
