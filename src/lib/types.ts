export const TOPIC_TAGS = [
  "AI models",
  "AI coding tools",
  "MCP",
  "frameworks",
  "dev tooling",
  "other",
] as const;

export type TopicTag = (typeof TOPIC_TAGS)[number];

export type ContentSource = "transcript" | "metadata_fallback" | "none";
export type VideoStatus = "summarized" | "fallback_summarized" | "failed";
export type RunStatus = "running" | "success" | "partial" | "failed";

export interface Channel {
  id: string;
  channel_id: string;
  name: string;
  handle: string | null;
  category: string;
  is_active: boolean;
  created_at: string;
}

export interface VideoDigest {
  id: string;
  video_id: string;
  channel_id: string;
  channel_name: string;
  title: string;
  url: string;
  thumbnail_url: string;
  published_at: string;
  description: string | null;
  tldr: string | null;
  key_points: string[];
  tools_mentioned: string[];
  topic_tag: TopicTag | string;
  content_source: ContentSource;
  status: VideoStatus;
  model_used: string | null;
  error_message: string | null;
  is_on_demand: boolean;
  created_at: string;
  updated_at: string;
}

export interface FetchRunError {
  stage?: string;
  channel?: string;
  video_id?: string;
  title?: string;
  message: string;
}

export interface FetchRun {
  id: string;
  trigger_source: string;
  status: RunStatus;
  channels_checked: number;
  videos_found: number;
  videos_summarized: number;
  videos_fallback: number;
  videos_failed: number;
  summary_message: string | null;
  error_details: FetchRunError[];
  started_at: string;
  finished_at: string | null;
}

export interface DailyDigest {
  id: string;
  digest_date: string;
  headline: string;
  summary: string;
  highlights: string[];
  top_tools: string[];
  video_count: number;
  model_used: string | null;
  created_at: string;
  updated_at: string;
}

export interface DigestPayload {
  videos: VideoDigest[];
  channels: Channel[];
  latestRun: FetchRun | null;
  dailyDigest: DailyDigest | null;
  dbConfigured: boolean;
  dbError: string | null;
}
