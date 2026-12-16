export interface ResolvedChannel {
  channel_id: string;
  name: string;
  handle: string | null;
}

export interface YouTubeChannelSearchResult {
  channel_id: string;
  name: string;
  handle: string | null;
  description: string;
}

/**
 * Searches YouTube directly for channels matching any name or topic (tech or general).
 * Uses YouTube's public channel-only filter (sp=EgIQAg==) — zero API quota, zero hallucination.
 */
export async function searchYouTubeChannels(
  query: string,
  limit = 5
): Promise<YouTubeChannelSearchResult[]> {
  const q = query.trim();
  if (!q) return [];

  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=EgIQAg%3D%3D`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": BROWSER_UA,
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    const html = await res.text();

    const results: YouTubeChannelSearchResult[] = [];
    const seen = new Set<string>();

    // Match each channelRenderer header in ytInitialData, then slice its local JSON window
    const headerRegex =
      /"channelRenderer":\{"channelId":"(UC[a-zA-Z0-9_-]{22})","title":\{"simpleText":"((?:[^"\\]|\\.)*)"\}/g;

    for (const m of html.matchAll(headerRegex)) {
      const channel_id = m[1];
      if (!channel_id || seen.has(channel_id)) continue;
      seen.add(channel_id);

      let name = m[2];
      try {
        name = JSON.parse(`"${m[2]}"`) as string;
      } catch {
        // keep raw
      }

      const startIdx = m.index ?? 0;
      const block = html.slice(startIdx, startIdx + 2400);
      const handleMatch = block.match(/"canonicalBaseUrl":"\/(@[^"]+)"/);
      const handle = handleMatch?.[1] || null;

      const descMatch = block.match(
        /"descriptionSnippet":\{"runs":\[(.*?)\]\}/
      );
      let description = "";
      if (descMatch?.[1]) {
        const texts = [...descMatch[1].matchAll(/"text":"((?:[^"\\]|\\.)*)"/g)]
          .map((t) => {
            try {
              return JSON.parse(`"${t[1]}"`) as string;
            } catch {
              return t[1];
            }
          })
          .join("");
        description = texts.trim();
      }

      results.push({
        channel_id,
        name: decodeHtmlEntities(name),
        handle,
        description:
          description || `YouTube channel matching "${q}".`,
      });

      if (results.length >= limit) break;
    }

    return results;
  } catch {
    return [];
  }
}

export interface VideoContentPayload {
  video_id: string;
  channel_id: string;
  channel_name: string;
  title: string;
  url: string;
  thumbnail_url: string;
  published_at: string;
  description: string;
  transcript: string;
  content_source: "transcript" | "metadata_fallback";
  transcript_note: string | null;
}

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const MAX_TRANSCRIPT_CHARS = 12000;

export function extractVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  const patterns = [
    /[?&]v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/live\/([a-zA-Z0-9_-]{11})/,
  ];

  for (const re of patterns) {
    const match = trimmed.match(re);
    if (match?.[1]) return match[1];
  }
  return null;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Samples head + middle + tail for long videos so summaries capture intro,
 * core technical demo, and final verdict without exceeding LLM context limits.
 */
export function smartTruncateTranscript(text: string): string {
  if (text.length <= MAX_TRANSCRIPT_CHARS) return text;
  const head = text.slice(0, 6000);
  const midStart = Math.max(6000, Math.floor(text.length / 2) - 1500);
  const mid = text.slice(midStart, midStart + 3000);
  const tail = text.slice(-3000);
  return `${head}\n\n[...middle section sampled for long video...]\n\n${mid}\n\n[...ending section...]\n\n${tail}`;
}

/**
 * Resolves a YouTube channel ID (UC...), @handle, or full channel URL
 * and verifies that its public YouTube RSS feed is reachable.
 */
export async function resolveYouTubeChannel(
  input: string
): Promise<ResolvedChannel> {
  const raw = input.trim();
  if (!raw) throw new Error("Please enter a YouTube channel URL, @handle, or UC... channel ID.");

  let channelId: string | null = null;
  let handle: string | null = null;

  if (/^UC[a-zA-Z0-9_-]{22}$/.test(raw)) {
    channelId = raw;
  } else {
    const directIdMatch = raw.match(/youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{22})/);
    if (directIdMatch?.[1]) {
      channelId = directIdMatch[1];
    } else {
      const handleMatch = raw.match(/@([a-zA-Z0-9._-]+)/);
      let targetUrl = raw;
      if (handleMatch) {
        handle = `@${handleMatch[1]}`;
        targetUrl = `https://www.youtube.com/${handle}`;
      } else if (!raw.startsWith("http")) {
        handle = `@${raw.replace(/^@/, "")}`;
        targetUrl = `https://www.youtube.com/${handle}`;
      }

      const res = await fetch(targetUrl, {
        headers: { "User-Agent": BROWSER_UA, "Accept-Language": "en-US,en;q=0.9" },
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) {
        throw new Error(`Could not open YouTube channel page (HTTP ${res.status}).`);
      }
      const html = await res.text();
      const idMatch =
        html.match(/"externalId":"(UC[a-zA-Z0-9_-]{22})"/) ||
        html.match(/"browseId":"(UC[a-zA-Z0-9_-]{22})"/) ||
        html.match(/channel_id=(UC[a-zA-Z0-9_-]{22})/);

      if (!idMatch?.[1]) {
        throw new Error("Could not resolve a YouTube channel ID (UC...) from that URL or handle.");
      }
      channelId = idMatch[1];
    }
  }

  // Verify the YouTube RSS feed works and extract canonical channel title
  const rssRes = await fetch(
    `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,
    { signal: AbortSignal.timeout(10000) }
  );
  if (!rssRes.ok) {
    throw new Error(`YouTube RSS feed for ${channelId} returned HTTP ${rssRes.status}.`);
  }
  const xml = await rssRes.text();
  const titleMatch = xml.match(/<title>([\s\S]*?)<\/title>/);
  const name = titleMatch?.[1] ? decodeHtmlEntities(titleMatch[1]) : channelId;

  return {
    channel_id: channelId,
    name,
    handle,
  };
}

/**
 * Fetches metadata + captions/transcript for a single YouTube video,
 * gracefully falling back to title + description when captions are unavailable.
 */
export async function fetchVideoContent(
  videoId: string
): Promise<VideoContentPayload> {
  const url = `https://www.youtube.com/watch?v=${videoId}`;
  const thumbnail_url = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  let title = `YouTube Video (${videoId})`;
  let channel_name = "YouTube";
  let channel_id = "on-demand";
  let published_at = new Date().toISOString();
  let description = "";
  let transcript = "";
  let content_source: "transcript" | "metadata_fallback" = "metadata_fallback";
  let transcript_note: string | null = null;

  // 1. Reliable title & author via YouTube oEmbed (no API key needed)
  try {
    const oembedRes = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (oembedRes.ok) {
      const oembed = (await oembedRes.json()) as {
        title?: string;
        author_name?: string;
      };
      if (oembed.title) title = oembed.title;
      if (oembed.author_name) channel_name = oembed.author_name;
    }
  } catch {
    // Continue to watch page fallback
  }

  // 2. Watch page for description, channel_id, publishDate, and captions
  try {
    const watchRes = await fetch(url, {
      headers: {
        "User-Agent": BROWSER_UA,
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(12000),
    });

    if (watchRes.ok) {
      const html = await watchRes.text();

      const cidMatch = html.match(/"channelId":"(UC[a-zA-Z0-9_-]{22})"/);
      if (cidMatch?.[1]) channel_id = cidMatch[1];

      const pubMatch = html.match(/"publishDate":"([^"]+)"/);
      if (pubMatch?.[1]) {
        const parsedDate = new Date(pubMatch[1]);
        if (!Number.isNaN(parsedDate.getTime())) {
          published_at = parsedDate.toISOString();
        }
      }

      const descMatch = html.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
      if (descMatch?.[1]) {
        try {
          description = (JSON.parse(`"${descMatch[1]}"`) as string).slice(0, 4000);
        } catch {
          description = "";
        }
      }

      const captionMatch = html.match(/"captionTracks":(\[.*?\])/);
      if (captionMatch?.[1]) {
        const tracks = JSON.parse(captionMatch[1]) as Array<{
          baseUrl?: string;
          languageCode?: string;
          kind?: string;
        }>;
        const chosen =
          tracks.find((t) => t.languageCode === "en" && !t.kind) ||
          tracks.find((t) => t.languageCode === "en") ||
          tracks.find((t) => t.languageCode?.startsWith("en")) ||
          tracks[0];

        if (chosen?.baseUrl) {
          const capRes = await fetch(chosen.baseUrl, {
            signal: AbortSignal.timeout(10000),
          });
          if (capRes.ok) {
            const capXml = await capRes.text();
            const parts = [...capXml.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)]
              .map((m) => decodeHtmlEntities(m[1]))
              .filter(Boolean);
            const joined = parts.join(" ");
            if (joined.length >= 120) {
              transcript = smartTruncateTranscript(joined);
              content_source = "transcript";
            } else {
              transcript_note =
                "Captions too short; summarized from title and description.";
            }
          }
        }
      }

      if (content_source !== "transcript" && !transcript_note) {
        transcript_note =
          "Captions unavailable or disabled on this video; summarized from title and description.";
      }
    } else {
      transcript_note = `YouTube watch page returned HTTP ${watchRes.status}; summarized from available metadata.`;
    }
  } catch (err) {
    transcript_note = `Transcript extraction skipped (${err instanceof Error ? err.message : "network limit"}); summarized from metadata.`;
  }

  return {
    video_id: videoId,
    channel_id,
    channel_name,
    title,
    url,
    thumbnail_url,
    published_at,
    description,
    transcript,
    content_source,
    transcript_note,
  };
}
