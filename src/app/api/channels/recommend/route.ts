import { NextRequest, NextResponse } from "next/server";
import { recommendChannelsByKeyword } from "@/lib/openrouter";
import { getPublicSupabase } from "@/lib/supabase";
import {
  resolveYouTubeChannel,
  searchYouTubeChannels,
} from "@/lib/youtube";

export const dynamic = "force-dynamic";
export const maxDuration = 45;

export interface VerifiedChannelRecommendation {
  channel_id: string;
  name: string;
  handle: string;
  category: string;
  reason: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { keyword?: string };
    const keyword = body.keyword?.trim() || "";
    if (keyword.length < 2) {
      return NextResponse.json(
        { error: "Please enter a topic, keyword, or channel name (at least 2 characters)." },
        { status: 400 }
      );
    }

    // Load currently tracked channels so we skip duplicates
    let existingIds = new Set<string>();
    let existingNames: string[] = [];
    const reader = getPublicSupabase();
    if (reader) {
      const { data } = await reader
        .from("channels")
        .select("channel_id, name");
      if (data) {
        existingIds = new Set(data.map((c) => c.channel_id as string));
        existingNames = data.map((c) => c.name as string);
      }
    }

    const seenIds = new Set<string>(existingIds);
    const verified: VerifiedChannelRecommendation[] = [];

    // 1. Live YouTube channel search first (instant, accurate for any creator name or general topic!)
    const ytMatches = await searchYouTubeChannels(keyword, 5);
    for (const ch of ytMatches) {
      if (seenIds.has(ch.channel_id)) continue;
      seenIds.add(ch.channel_id);
      verified.push({
        channel_id: ch.channel_id,
        name: ch.name,
        handle: ch.handle || ch.channel_id,
        category: keyword,
        reason: ch.description.slice(0, 140),
      });
    }

    // 2. If fewer than 4 live matches, supplement with AI-curated + RSS-verified recommendations
    let modelUsed: string | null = null;
    if (verified.length < 4) {
      try {
        const ai = await recommendChannelsByKeyword(keyword, [
          ...existingNames,
          ...verified.map((v) => v.name),
        ]);
        modelUsed = ai.modelUsed;

        const settled = await Promise.allSettled(
          ai.candidates.map(async (cand) => {
            const resolved = await resolveYouTubeChannel(cand.handle);
            return {
              channel_id: resolved.channel_id,
              name: resolved.name || cand.name,
              handle: resolved.handle || cand.handle,
              category: cand.category,
              reason: cand.reason,
            } satisfies VerifiedChannelRecommendation;
          })
        );

        for (const result of settled) {
          if (result.status !== "fulfilled") continue;
          const ch = result.value;
          if (seenIds.has(ch.channel_id)) continue;
          seenIds.add(ch.channel_id);
          verified.push(ch);
          if (verified.length >= 5) break;
        }
      } catch {
        // Live YouTube search results are still returned gracefully even if LLM rate-limits
      }
    }

    return NextResponse.json({
      recommendations: verified.slice(0, 5),
      modelUsed: modelUsed || "youtube_live_search",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not search YouTube channels right now.",
      },
      { status: 500 }
    );
  }
}
