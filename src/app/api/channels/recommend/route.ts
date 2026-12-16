import { NextRequest, NextResponse } from "next/server";
import { recommendChannelsByKeyword } from "@/lib/openrouter";
import { getPublicSupabase } from "@/lib/supabase";
import { resolveYouTubeChannel } from "@/lib/youtube";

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
        { error: "Please enter a topic or keyword (at least 2 characters)." },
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

    // 1. Ask OpenRouter free tier for real channel candidates
    const { candidates, modelUsed } = await recommendChannelsByKeyword(
      keyword,
      existingNames
    );

    if (candidates.length === 0) {
      return NextResponse.json({
        recommendations: [],
        modelUsed,
        message: "No channel recommendations found for that keyword. Try a broader topic.",
      });
    }

    // 2. Live-verify every candidate against YouTube & RSS (prevents hallucinated handles!)
    const settled = await Promise.allSettled(
      candidates.map(async (cand) => {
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

    const seenIds = new Set<string>(existingIds);
    const verified: VerifiedChannelRecommendation[] = [];

    for (const result of settled) {
      if (result.status !== "fulfilled") continue;
      const ch = result.value;
      if (seenIds.has(ch.channel_id)) continue;
      seenIds.add(ch.channel_id);
      verified.push(ch);
      if (verified.length >= 5) break;
    }

    return NextResponse.json({
      recommendations: verified,
      modelUsed,
      checkedCount: candidates.length,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not fetch AI channel recommendations right now.",
      },
      { status: 500 }
    );
  }
}
