import { TOPIC_TAGS, type TopicTag, type VideoDigest } from "./types";
import type { VideoContentPayload } from "./youtube";

export interface GeneratedVideoSummary {
  tldr: string;
  key_points: string[];
  tools_mentioned: string[];
  topic_tag: TopicTag;
  model_used: string;
}

export interface GeneratedDailyDigest {
  headline: string;
  summary: string;
  highlights: string[];
  top_tools: string[];
  model_used: string;
}

const DEFAULT_PRIMARY_MODEL = "nvidia/nemotron-3.5-super-vl:free";
const DEFAULT_FALLBACK_MODELS = [
  "nvidia/nemotron-3.5-lightning:free",
  "openrouter/free",
];

function isFreeModel(modelId: string): boolean {
  return modelId === "openrouter/free" || modelId.endsWith(":free");
}

function getModelChain(): string[] {
  const primary =
    process.env.OPENROUTER_PRIMARY_MODEL?.trim() || DEFAULT_PRIMARY_MODEL;
  const fallbacks = (
    process.env.OPENROUTER_FALLBACK_MODELS ||
    DEFAULT_FALLBACK_MODELS.join(",")
  )
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  const freeOnly = [...new Set([primary, ...fallbacks])].filter(isFreeModel);
  return freeOnly.length > 0
    ? freeOnly
    : [DEFAULT_PRIMARY_MODEL, ...DEFAULT_FALLBACK_MODELS];
}

function normalizeTag(raw: unknown): TopicTag {
  if (typeof raw !== "string") return "other";
  const found = TOPIC_TAGS.find(
    (t) => t.toLowerCase() === raw.trim().toLowerCase()
  );
  return found ?? "other";
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Model response did not contain a valid JSON object.");
  }
  return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
}

async function callOpenRouterWithFallback(
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 1200
): Promise<{ parsed: Record<string, unknown>; modelUsed: string }> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error(
      "OPENROUTER_API_KEY is not configured on the server."
    );
  }

  const models = getModelChain();
  const errors: string[] = [];

  for (const model of models) {
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer":
            process.env.NEXT_PUBLIC_APP_URL ||
            "https://github.com/wisnufdewantara/youtube-tech-digest",
          "X-Title": "YouTube Tech Digest",
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: maxTokens,
          reasoning: { enabled: false },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(25000),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        errors.push(`${model}: HTTP ${res.status} ${errBody.slice(0, 140)}`);
        continue;
      }

      const data = (await res.json()) as {
        model?: string;
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data.choices?.[0]?.message?.content;
      if (!content) {
        errors.push(`${model}: empty completion`);
        continue;
      }

      const parsed = extractJsonObject(content);
      return { parsed, modelUsed: data.model || model };
    } catch (err) {
      errors.push(
        `${model}: ${err instanceof Error ? err.message : "unknown error"}`
      );
    }
  }

  throw new Error(
    `All OpenRouter free-tier models failed (${errors.join(" | ")})`
  );
}

export const VIDEO_SUMMARY_SYSTEM_PROMPT = `You are a senior AI & software engineering editor writing for busy developers.
Return ONLY a valid JSON object (no markdown fences, no commentary) with this exact schema:
{
  "tldr": "One crisp sentence (max 180 chars) stating what the video is about and why a developer should care.",
  "key_points": ["3 to 5 concise, concrete technical takeaways"],
  "tools_mentioned": ["Exact names of AI models, tools, libraries, frameworks, MCP servers, or products explicitly mentioned in the source text"],
  "topic_tag": "Exactly one of: AI models | AI coding tools | MCP | frameworks | dev tooling | other"
}
Strict rules:
- NEVER hallucinate or guess tool, model, or library names not explicitly present in the provided text.
- If no specific tools/models are named, return an empty array [].
- Keep key_points factual and scannable (each under 140 chars).
- If summarizing from description only, stick strictly to what is stated.`;

export async function summarizeVideoContent(
  video: VideoContentPayload
): Promise<GeneratedVideoSummary> {
  const userPrompt =
    video.content_source === "transcript"
      ? `TITLE: ${video.title}\nCHANNEL: ${video.channel_name}\nDESCRIPTION: ${video.description.slice(0, 1200)}\n\nTRANSCRIPT:\n${video.transcript}`
      : `TITLE: ${video.title}\nCHANNEL: ${video.channel_name}\nNOTE: No captions available. Summarize strictly from title and description without inventing details.\n\nDESCRIPTION:\n${video.description || "(No description provided)"}`;

  const { parsed, modelUsed } = await callOpenRouterWithFallback(
    VIDEO_SUMMARY_SYSTEM_PROMPT,
    userPrompt,
    1200
  );

  const tldr =
    typeof parsed.tldr === "string" && parsed.tldr.trim()
      ? parsed.tldr.trim()
      : video.title;

  const keyPoints = Array.isArray(parsed.key_points)
    ? parsed.key_points
        .map((p) => String(p).trim())
        .filter(Boolean)
        .slice(0, 5)
    : [];

  const toolsMentioned = Array.isArray(parsed.tools_mentioned)
    ? [
        ...new Set(
          parsed.tools_mentioned.map((t) => String(t).trim()).filter(Boolean)
        ),
      ].slice(0, 12)
    : [];

  return {
    tldr,
    key_points:
      keyPoints.length > 0
        ? keyPoints
        : ["Summary generated from available video metadata."],
    tools_mentioned: toolsMentioned,
    topic_tag: normalizeTag(parsed.topic_tag),
    model_used: modelUsed,
  };
}

export interface RecommendedChannelCandidate {
  name: string;
  handle: string;
  category: string;
  reason: string;
}

export async function recommendChannelsByKeyword(
  keyword: string,
  existingNames: string[]
): Promise<{ candidates: RecommendedChannelCandidate[]; modelUsed: string }> {
  const systemPrompt = `You are a helpful YouTube channel curator.
Given ANY topic, interest, or creator name (tech, AI, automotive, finance, cooking, tutorials, etc.), recommend 6 real, well-known, active YouTube channels that match the user's exact query.
Return ONLY a valid JSON object (no markdown fences) with this exact schema:
{
  "channels": [
    {
      "name": "Official channel name",
      "handle": "@exactyoutubehandle",
      "category": "Short 2-4 word topic category matching the query",
      "reason": "One short sentence (max 110 chars) explaining what this channel covers."
    }
  ]
}
Strict rules:
- Match the user's actual topic or creator name faithfully (do NOT force non-tech queries into programming).
- Only suggest real, established YouTube channels with accurate @handles.
- Do NOT suggest channels already in the user's tracked list.`;

  const userPrompt = `Topic / keyword: "${keyword}"
Already tracked channels (skip these): ${existingNames.length > 0 ? existingNames.join(", ") : "none"}`;

  const { parsed, modelUsed } = await callOpenRouterWithFallback(
    systemPrompt,
    userPrompt,
    700
  );

  const rawList = Array.isArray(parsed.channels) ? parsed.channels : [];
  const candidates: RecommendedChannelCandidate[] = rawList
    .map((item) => {
      const obj = item as Record<string, unknown>;
      const name = typeof obj.name === "string" ? obj.name.trim() : "";
      const rawHandle = typeof obj.handle === "string" ? obj.handle.trim() : "";
      const handle = rawHandle
        ? rawHandle.startsWith("@")
          ? rawHandle
          : `@${rawHandle}`
        : "";
      const category =
        typeof obj.category === "string" && obj.category.trim()
          ? obj.category.trim()
          : keyword;
      const reason =
        typeof obj.reason === "string" && obj.reason.trim()
          ? obj.reason.trim()
          : `Covers ${keyword} on YouTube.`;
      return { name, handle, category, reason };
    })
    .filter((c) => Boolean(c.name && c.handle))
    .slice(0, 7);

  return { candidates, modelUsed };
}

export async function generateDailyDigestSummary(
  videos: VideoDigest[]
): Promise<GeneratedDailyDigest> {
  const systemPrompt = `You are an engineering news editor synthesizing today's developer YouTube videos into a 20-second briefing.
Return ONLY a valid JSON object (no markdown fences) with this exact schema:
{
  "headline": "Punchy 1-line headline (max 110 chars) capturing the biggest dev/AI theme across these videos",
  "summary": "2 concise sentences synthesizing what happened today for software developers.",
  "highlights": ["3 to 4 brief cross-video bullet takeaways"],
  "top_tools": ["Up to 6 tools/models/frameworks mentioned across the videos"]
}
Only reference facts and tools explicitly present in the provided video summaries.`;

  const digestInput = videos
    .slice(0, 12)
    .map(
      (v, i) =>
        `${i + 1}. [${v.topic_tag}] "${v.title}" (${v.channel_name})\n   TL;DR: ${v.tldr || v.title}\n   Tools: ${(v.tools_mentioned || []).join(", ") || "none"}`
    )
    .join("\n\n");

  const { parsed, modelUsed } = await callOpenRouterWithFallback(
    systemPrompt,
    `Synthesize these ${videos.length} recent developer videos:\n\n${digestInput}`,
    600
  );

  return {
    headline:
      typeof parsed.headline === "string" && parsed.headline.trim()
        ? parsed.headline.trim()
        : "Today in AI & Developer Tooling",
    summary:
      typeof parsed.summary === "string" && parsed.summary.trim()
        ? parsed.summary.trim()
        : `Synthesized ${videos.length} new videos across tracked developer channels.`,
    highlights: Array.isArray(parsed.highlights)
      ? parsed.highlights.map((h) => String(h).trim()).filter(Boolean).slice(0, 4)
      : [],
    top_tools: Array.isArray(parsed.top_tools)
      ? [...new Set(parsed.top_tools.map((t) => String(t).trim()).filter(Boolean))].slice(0, 6)
      : [],
    model_used: modelUsed,
  };
}
