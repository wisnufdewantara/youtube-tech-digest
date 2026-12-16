# YouTube Tech Digest

An automated, developer-focused web app that tracks leading AI and developer-tooling YouTube channels, summarizes new videos into scannable 10-second briefs, and surfaces what is worth watching without needing to scrub through hours of video.

- **Live App:** https://youtube-tech-digest.vercel.app
- **Public Repository:** https://github.com/wisnufdewantara/youtube-tech-digest

### Project Documentation & QA
| Document | Purpose |
| :--- | :--- |
| **[README.md](./README.md)** *(this file)* | Technical architecture, LLM prompt, limits & failure handling, and local setup |
| **[docs/PRD.md](./docs/PRD.md)** | Product Requirements Document (target users, core & bonus acceptance criteria) |
| **[docs/USER-GUIDE.md](./docs/USER-GUIDE.md)** | Plain-language user tutorial for browsing, summarizing URLs, and discovering channels |
| **[docs/FUNCTIONAL-TESTING.md](./docs/FUNCTIONAL-TESTING.md)** | Automated functional test matrix & verified 9/9 live test report (`npm run test:functional`) |

---

## 1. Overview

Developer news—new AI models, AI coding tools, MCP (Model Context Protocol) servers, agent frameworks, and dev tooling—often breaks first on YouTube. **YouTube Tech Digest** automatically discovers new videos from curated developer channels every 2 hours, generates a structured AI summary (one-sentence TL;DR, 3–5 concrete key points, explicitly mentioned tools/models/libraries, and a topic tag), and displays them newest-first in a clean, scannable web interface.

In addition to all six core requirements, the app includes persistent PostgreSQL storage (deduplication), instant search & filtering by keyword/tool/topic/channel, live channel management without code changes, an on-demand **Paste a URL** summarizer, and a **"What Happened Today"** cross-video Daily Digest.

---

## 2. Architecture

The system separates **orchestration & ingestion (n8n)** from **storage (Supabase)** and **presentation & interactive APIs (Next.js on Vercel)**:

```mermaid
flowchart LR
    subgraph n8n["n8n Cloud (Automated Orchestrator — Every 2h)"]
        S[Schedule / Manual / Webhook Trigger] --> C[Load Active Channels]
        C --> R[Fetch YouTube Channel RSS XML]
        R --> D[Parse & Deduplicate vs Supabase]
        D --> T[Extract Captions or Metadata Fallback]
        T --> L1["OpenRouter Primary (:free)"]
        L1 -- "429 / Error" --> L2["OpenRouter Fallback (openrouter/free)"]
        L1 --> V[Validate JSON & Anti-Hallucination Check]
        L2 --> V
        V --> W[Save Videos & Finalize fetch_runs Log]
    end

    subgraph DB["Supabase PostgreSQL (Free Tier)"]
        T1[(channels)]
        T2[(videos)]
        T3[(fetch_runs)]
        T4[(daily_digests)]
    end

    subgraph Web["Next.js App (Vercel Free Tier)"]
        UI[Digest Feed + Filters + Status Banner]
        CH[Manage Channels Modal]
        OD[Paste a URL + Daily Digest]
    end

    C <--> T1
    D <--> T2
    W --> T2
    W --> T3
    T1 & T2 & T3 & T4 --> UI
    CH -- "POST / PATCH / DELETE /api/channels" --> T1
    OD -- "POST /api/summarize (n8n Webhook or OpenRouter fallback)" --> T2
    OD -- "POST /api/daily-digest" --> T4
```

### Module Structure

```text
├── n8n/
│   ├── 01-auto-fetch-digest.json           # Scheduled 2-hour fetch & summarize workflow (sanitized)
│   └── 02-on-demand-summarize-webhook.json # On-demand URL summarizer webhook workflow (sanitized)
├── supabase/
│   └── schema.sql                          # Tables, indexes, RLS policies, role GRANTs & 6 seed channels
└── src/
    ├── lib/
    │   ├── types.ts                       # Shared domain types (VideoDigest, Channel, FetchRun, DailyDigest)
    │   ├── supabase.ts                    # Public read-only + server service-role clients with safe guards
    │   ├── youtube.ts                     # Channel handle/URL resolver, RSS/oEmbed/caption extractor & smart truncation
    │   └── openrouter.ts                  # Grounded prompt, free-only model guard, multi-model fallback chain
    ├── app/
    │   ├── page.tsx                       # Dynamic SSR entry point loading digest data from Supabase
    │   └── api/
    │       ├── digest/route.ts            # GET combined digest payload
    │       ├── channels/route.ts          # GET/POST/PATCH/DELETE tracked channels (no code change)
    │       ├── summarize/route.ts         # POST on-demand URL summarizer (cached -> n8n -> OpenRouter)
    │       ├── daily-digest/route.ts      # POST cross-video "What Happened Today" briefing
    │       └── trigger-fetch/route.ts     # POST optional manual trigger to n8n webhook
    └── components/
        ├── DigestClient.tsx               # Main interactive feed shell
        ├── StatusBanner.tsx               # Live pipeline health & graceful failure notice bar
        ├── DailyDigestCard.tsx            # "What Happened Today" synthesis card
        ├── FilterBar.tsx                  # Keyword/tool search, topic pills, channel filter
        ├── VideoCard.tsx                  # Scannable developer digest card
        ├── ChannelManagerModal.tsx        # Add/pause/remove YouTube channels via @handle, URL, or UC ID
        └── SummarizeUrlModal.tsx          # On-demand "Paste a URL" modal
```

---

## 3. Tech Choices

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Frontend & API** | **Next.js (App Router, TypeScript, Tailwind CSS)** | Single cohesive codebase, fast SSR/dynamic reads from Supabase, clean API route handlers, and zero-config deployment on Vercel's free tier. |
| **Database** | **Supabase PostgreSQL (Free Tier)** | Persistent storage with `UNIQUE (video_id)` deduplication, GIN index on `tools_mentioned`, Row Level Security (public read-only, server/n8n writes via secret key), and clean SQL schema. |
| **Orchestration & Scheduling** | **n8n Cloud (14-day free trial)** | Visual, resilient workflow automation that runs every 2 hours (far more frequent than Vercel Hobby's 1x/day cron limit), keeps live credentials & execution history isolated from the frontend repo, and natively supports error-branching for LLM fallbacks. Exported sanitized workflow JSONs live in `n8n/`. |
| **YouTube Ingestion** | **YouTube Channel RSS Feeds + oEmbed + Watch-page Captions** | 100% free with **zero YouTube Data API quota consumption**. RSS returns the 15 most recent videos per channel with title, `videoId`, publish timestamp, and description. |
| **LLM** | **OpenRouter Free Tier** (`nvidia/nemotron-3.5-super-vl:free` → `nvidia/nemotron-3.5-lightning:free` → `openrouter/free`) | Free-tier access with 1M context window and automatic routing across healthy free providers via `openrouter/free`. A strict `isFreeModel()` guard in code guarantees paid models can never be invoked. |
| **Hosting** | **Vercel (Hobby Free Tier)** | Fast global edge hosting for the Next.js app, automatic deploys from GitHub `main`, and secure environment variable management. |

---

## 4. How Fetching Works

1. **Schedule & Triggers:** The private n8n Cloud workflow runs automatically **every 2 hours** via a `Schedule Trigger`, and also supports manual runs and an authenticated `POST` webhook (`X-Webhook-Secret`).
2. **Dynamic Channel List (No Code Changes):** On every run, n8n queries active rows (`is_active = true`) from the Supabase `channels` table. Adding, pausing, or removing a channel in the web UI's **Channels** modal (accepting any `@handle`, channel URL, or `UC...` ID) immediately takes effect on the next run with zero code changes or redeploys.
   - **Default 6 tracked channels:** Fireship, Theo - t3.gg, AI Explained, Matthew Berman, Matt Wolfe, and IndyDevDan.
3. **Deduplication & Cost Control:**
   - The `videos` table enforces `UNIQUE (video_id)`.
   - Before extracting transcripts or calling the LLM, n8n loads existing `video_id`s where `status != 'failed'` and skips them, guaranteeing the app **never summarizes the same video twice** while still allowing previously failed videos to retry automatically.
   - Each scheduled run caps processing at **5 new videos per run** (newest first, up to 3 recent videos per channel) to stay safely inside OpenRouter's free-tier rate limits.
4. **Run Telemetry:** Every run creates and finalizes a row in `fetch_runs` (`status`, `channels_checked`, `videos_found`, `videos_summarized`, `videos_fallback`, `videos_failed`, `error_details`), which powers the live **Status Banner** on the Digest page.

---

## 5. Summarization

### Model Chain (Free Tier Only)
1. **Primary:** `nvidia/nemotron-3.5-super-vl:free` (fast ~1.6–2.5s latency, 1M context)
2. **Fallback 1:** `nvidia/nemotron-3.5-lightning:free` (1M context)
3. **Fallback 2:** `openrouter/free` (OpenRouter's auto-router across currently healthy `:free` models)

Every call passes `reasoning: { enabled: false }` and `temperature: 0.2` (see Section 6 for why disabling hidden reasoning tokens was essential).

### Video Content Extraction & Long-Video Handling
- For each new video, the pipeline fetches the YouTube watch page and looks for English `captionTracks` (preferring manual English captions, then auto-generated English, then any available track).
- **Long-video smart sampling:** If a transcript exceeds 12,000 characters, `smartTruncateTranscript()` preserves the **first 6,000 chars (intro & setup)** + **middle 3,000 chars (core technical demo)** + **final 3,000 chars (verdict & conclusions)** so long podcasts or tutorials do not lose their conclusions.
- **No-caption fallback:** If captions are disabled, empty, or throttled by YouTube on cloud IPs, the pipeline automatically falls back to **title + channel + full video description** and tags the record `content_source: "metadata_fallback"` (`status: "fallback_summarized"`). The UI renders an explicit amber badge: **`From description — no captions`**.

### System Prompt (Grounded & Anti-Hallucination)

```text
You are a senior AI & software engineering editor writing for busy developers.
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
- If summarizing from description only, stick strictly to what is stated.
```

---

## 6. Limits and Failures

Every real-world failure mode encountered during build and live testing is handled gracefully without crashing or showing a blank page:

| Real-World Limit / Failure | What Happened | How the App Handles It |
| :--- | :--- | :--- |
| **YouTube Data API daily quota (10,000 units/day)** | Polling multiple channels with Search API burns quota quickly. | Replaced API polling with **YouTube Channel RSS feeds** + **oEmbed** (zero quota, no API key needed). |
| **Videos without captions / cloud IP caption throttling** | During live tests on Fireship & cloud runners, YouTube caption XML frequently returned empty or short responses. | Automatic fallback to **title + description** with `content_source = "metadata_fallback"` and a transparent **`From description — no captions`** badge in the UI. |
| **OpenRouter free-tier `429` upstream rate limits** | Specific `:free` models (e.g., `gemma-4-31b-it:free`, `glm-5.3:free`) returned HTTP `429` upstream rate limits during live testing. | Multi-model `:free` fallback chain ending in `openrouter/free`, batch cap of 5 videos/run, and `status = 'failed'` records that retry automatically on the next scheduled run. |
| **Empty completions on free reasoning models** | Live testing revealed that Nemotron & other modern `:free` models spent `max_tokens` on hidden reasoning tokens, returning `content: null`. | Explicitly passed `reasoning: { enabled: false }` in both `src/lib/openrouter.ts` and the n8n HTTP Request nodes, cutting latency to ~2s and eliminating empty JSON responses. |
| **Supabase free-tier 7-day auto-pause** | Supabase pauses free-tier databases after 7 consecutive days of zero activity. | n8n queries `channels` and writes `fetch_runs` every 2 hours, keeping the database continuously active well beyond the 7-day requirement. |
| **Database or pipeline outage** | If Supabase credentials are missing, RLS/grants fail, or an n8n run fails partway. | Server-side `loadDigestData()` never throws uncaught errors; `StatusBanner` displays clear health status (`Healthy`, `Partial`, `Failed`, or `Database notice`) with expandable per-video error details while still rendering cached summaries. |

---

## 7. Local Setup

### Prerequisites
- Node.js 20+ and npm
- A free [Supabase](https://supabase.com) project
- A free [OpenRouter](https://openrouter.ai) API key (set Credit Limit to `$0` if your account holds a balance)
- Optional: [n8n Cloud](https://n8n.io) or self-hosted n8n to run the automated 2-hour workflow

### Steps

1. **Clone and install dependencies:**
   ```bash
   git clone https://github.com/wisnufdewantara/youtube-tech-digest.git
   cd youtube-tech-digest
   npm install
   ```

2. **Initialize the Supabase database:**
   - Open your Supabase Dashboard → **SQL Editor**.
   - Paste and run the entire contents of `supabase/schema.sql`.
   - This creates `channels`, `videos`, `fetch_runs`, and `daily_digests`, configures RLS & explicit `GRANT` privileges, and seeds 6 verified AI/dev channels.

3. **Configure environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable key), `SUPABASE_SERVICE_ROLE_KEY` (secret key), and `OPENROUTER_API_KEY`.

4. **Run locally:**
   ```bash
   npm run dev
   ```
   Open http://localhost:3000.

5. **Import automated workflows into n8n (optional for local, used in production):**
   - Import `n8n/01-auto-fetch-digest.json` and `n8n/02-on-demand-summarize-webhook.json` into your n8n workspace (all credential IDs are sanitized placeholders).
   - Attach your private `Supabase API`, `OpenRouter API` (`Authorization: Bearer <key>`), and `Digest Webhook Secret` (`X-Webhook-Secret`) credentials inside n8n, then **Publish** to activate the 2-hour schedule.
   - Locally, the **Paste a URL** tile, **AI Channel Discovery / Manage Channels** modal, and **Daily Digest** also work out of the box via `src/lib/youtube.ts` and `src/lib/openrouter.ts`.

---

## 8. AI Tools Used

- **Antigravity (Gemini):** Used as a pair-programming assistant throughout the project for scaffolding the Next.js App Router structure, drafting the Supabase SQL schema and RLS/GRANT rules, generating the sanitized n8n workflow JSONs, debugging live OpenRouter free-tier reasoning-model behavior (`reasoning: { enabled: false }`), and drafting/reviewing documentation.
- **Architectural & product decisions** (hybrid n8n + Next.js separation, channel curation, credential isolation, live testing of OpenRouter/Supabase/n8n, and deployment verification) were driven and verified end-to-end by me.

---

## 9. Next Steps

Given more time beyond the 24-hour window, I would add:
- **More reliable transcript extraction for cloud IPs:** Integrate a lightweight self-hosted `yt-dlp` / residential-friendly caption worker or audio-chunk Whisper fallback so a higher percentage of videos summarize from full transcripts rather than description fallback.
- **Automated daily digest scheduling:** Add a daily 08:00 UTC branch in n8n to automatically refresh the "What Happened Today" briefing into `daily_digests`.
- **Personalized digests & notifications:** Optional Slack/Discord/email webhook delivery for specific topic tags (e.g., `MCP` or `AI coding tools`).
- **Evaluation harness:** Automated prompt regression tests checking tool-name precision/recall against a labeled set of 20 developer videos.
