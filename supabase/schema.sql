-- ==============================================================================
-- YouTube Tech Digest — Supabase PostgreSQL Schema
-- Run this entire script in Supabase Dashboard -> SQL Editor
-- ==============================================================================

-- 1. Channels tracked by the automated fetcher (no code change needed to edit)
CREATE TABLE IF NOT EXISTS public.channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  handle TEXT,
  category TEXT NOT NULL DEFAULT 'AI & Dev Tooling',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Videos & AI-generated summaries (deduplicated by unique video_id)
CREATE TABLE IF NOT EXISTS public.videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id TEXT UNIQUE NOT NULL,
  channel_id TEXT NOT NULL,
  channel_name TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  thumbnail_url TEXT NOT NULL,
  published_at TIMESTAMPTZ NOT NULL,
  description TEXT,
  tldr TEXT,
  key_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  tools_mentioned TEXT[] NOT NULL DEFAULT '{}',
  topic_tag TEXT NOT NULL DEFAULT 'other',
  content_source TEXT NOT NULL DEFAULT 'transcript'
    CHECK (content_source IN ('transcript', 'metadata_fallback', 'none')),
  status TEXT NOT NULL DEFAULT 'summarized'
    CHECK (status IN ('summarized', 'fallback_summarized', 'failed')),
  model_used TEXT,
  error_message TEXT,
  is_on_demand BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Automated fetch & summarize run logs (powers live status & graceful failure UI)
CREATE TABLE IF NOT EXISTS public.fetch_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trigger_source TEXT NOT NULL DEFAULT 'n8n_schedule',
  status TEXT NOT NULL DEFAULT 'running'
    CHECK (status IN ('running', 'success', 'partial', 'failed')),
  channels_checked INT NOT NULL DEFAULT 0,
  videos_found INT NOT NULL DEFAULT 0,
  videos_summarized INT NOT NULL DEFAULT 0,
  videos_fallback INT NOT NULL DEFAULT 0,
  videos_failed INT NOT NULL DEFAULT 0,
  summary_message TEXT,
  error_details JSONB NOT NULL DEFAULT '[]'::jsonb,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ
);

-- 4. Daily Digest ("What happened today" cross-video synthesis)
CREATE TABLE IF NOT EXISTS public.daily_digests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  digest_date DATE UNIQUE NOT NULL,
  headline TEXT NOT NULL,
  summary TEXT NOT NULL,
  highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  top_tools TEXT[] NOT NULL DEFAULT '{}',
  video_count INT NOT NULL DEFAULT 0,
  model_used TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for fast digest browsing, filtering, and search
CREATE INDEX IF NOT EXISTS idx_videos_published_at ON public.videos (published_at DESC);
CREATE INDEX IF NOT EXISTS idx_videos_topic_tag ON public.videos (topic_tag);
CREATE INDEX IF NOT EXISTS idx_videos_channel_id ON public.videos (channel_id);
CREATE INDEX IF NOT EXISTS idx_videos_status ON public.videos (status);
CREATE INDEX IF NOT EXISTS idx_videos_tools_gin ON public.videos USING GIN (tools_mentioned);
CREATE INDEX IF NOT EXISTS idx_fetch_runs_started_at ON public.fetch_runs (started_at DESC);
CREATE INDEX IF NOT EXISTS idx_daily_digests_date ON public.daily_digests (digest_date DESC);

-- Auto-update updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_videos_updated_at ON public.videos;
CREATE TRIGGER trg_videos_updated_at
  BEFORE UPDATE ON public.videos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_daily_digests_updated_at ON public.daily_digests;
CREATE TRIGGER trg_daily_digests_updated_at
  BEFORE UPDATE ON public.daily_digests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Explicit role privileges (required for Supabase publishable/secret keys)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.channels, public.videos, public.fetch_runs, public.daily_digests TO anon, authenticated;
GRANT ALL ON public.channels, public.videos, public.fetch_runs, public.daily_digests TO service_role;

-- Row Level Security (public read-only; writes only via service_role from n8n & server routes)
ALTER TABLE public.channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fetch_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_digests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read channels" ON public.channels;
CREATE POLICY "Public read channels" ON public.channels
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read videos" ON public.videos;
CREATE POLICY "Public read videos" ON public.videos
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read fetch_runs" ON public.fetch_runs;
CREATE POLICY "Public read fetch_runs" ON public.fetch_runs
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read daily_digests" ON public.daily_digests;
CREATE POLICY "Public read daily_digests" ON public.daily_digests
  FOR SELECT USING (true);

-- Seed 6 verified, active AI & Developer Tooling YouTube channels
INSERT INTO public.channels (channel_id, name, handle, category, is_active)
VALUES
  ('UCsBjURrPoezykLs9EqgamOA', 'Fireship', '@Fireship', 'Dev Tooling & AI News', true),
  ('UCbRP3c757lWg9M-U7TyEkXA', 'Theo - t3.gg', '@t3dotgg', 'AI Coding & Web Dev', true),
  ('UCNJ1Ymd5yFuUPtn21xtRbbw', 'AI Explained', '@aiexplained-official', 'AI Models & Research', true),
  ('UCawZsQWqfGSbCI5yjkdVkTA', 'Matthew Berman', '@matthew_berman', 'AI Models & Agents', true),
  ('UChpleBmo18P08aKCIgti38g', 'Matt Wolfe', '@mreflow', 'AI Tools & Industry', true),
  ('UC_x36zCEGilGpB1m-V4gmjg', 'IndyDevDan', '@indydevdan', 'AI Coding Tools & MCP', true)
ON CONFLICT (channel_id) DO NOTHING;
