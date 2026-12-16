import { createClient, SupabaseClient } from "@supabase/supabase-js";
import type {
  Channel,
  DailyDigest,
  DigestPayload,
  FetchRun,
  VideoDigest,
} from "./types";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export function getPublicSupabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getAdminSupabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return null;
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function parseJsonArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (typeof value === "string" && value.trim().startsWith("[")) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed as T[];
    } catch {
      return [];
    }
  }
  return [];
}

export async function loadDigestData(): Promise<DigestPayload> {
  const client = getPublicSupabase();
  if (!client) {
    return {
      videos: [],
      channels: [],
      latestRun: null,
      dailyDigest: null,
      dbConfigured: false,
      dbError:
        "Supabase environment variables are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  try {
    const [videosRes, channelsRes, runRes, dailyRes] = await Promise.all([
      client
        .from("videos")
        .select("*")
        .order("published_at", { ascending: false })
        .limit(100),
      client
        .from("channels")
        .select("*")
        .order("created_at", { ascending: true }),
      client
        .from("fetch_runs")
        .select("*")
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      client
        .from("daily_digests")
        .select("*")
        .order("digest_date", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const firstError =
      videosRes.error || channelsRes.error || runRes.error || dailyRes.error;

    if (firstError) {
      return {
        videos: (videosRes.data as VideoDigest[]) ?? [],
        channels: (channelsRes.data as Channel[]) ?? [],
        latestRun: (runRes.data as FetchRun) ?? null,
        dailyDigest: (dailyRes.data as DailyDigest) ?? null,
        dbConfigured: true,
        dbError: `Database query warning: ${firstError.message}`,
      };
    }

    return {
      videos: ((videosRes.data as VideoDigest[]) ?? []).map((v) => ({
        ...v,
        key_points: parseJsonArray<string>(v.key_points),
        tools_mentioned: parseJsonArray<string>(v.tools_mentioned),
      })),
      channels: (channelsRes.data as Channel[]) ?? [],
      latestRun: runRes.data
        ? {
            ...(runRes.data as FetchRun),
            error_details: parseJsonArray(runRes.data.error_details),
          }
        : null,
      dailyDigest: dailyRes.data
        ? {
            ...(dailyRes.data as DailyDigest),
            highlights: parseJsonArray<string>(dailyRes.data.highlights),
            top_tools: parseJsonArray<string>(dailyRes.data.top_tools),
          }
        : null,
      dbConfigured: true,
      dbError: null,
    };
  } catch (err) {
    return {
      videos: [],
      channels: [],
      latestRun: null,
      dailyDigest: null,
      dbConfigured: true,
      dbError: `Unable to connect to Supabase: ${err instanceof Error ? err.message : "Unknown error"}`,
    };
  }
}
