# Product Requirements Document (PRD) — YouTube Tech Digest

- **Product Name:** YouTube Tech Digest
- **Version:** 1.0
- **Live URL:** https://youtube-tech-digest.vercel.app
- **Repository:** https://github.com/wisnufdewantara/youtube-tech-digest
- **Last Updated:** December 16, 2026

---

## 1. Problem Statement

Fast-moving developments in AI models, AI coding tools, Model Context Protocol (MCP) servers, agent frameworks, and developer tooling frequently break first on YouTube. Busy engineers—as well as non-technical or senior readers following tech trends—lack the time to watch hours of long-form videos just to determine which ones are worth watching.

**YouTube Tech Digest** solves this by automatically collecting newly published videos from curated channels, generating structured, grounded AI summaries, and presenting them in a single, high-contrast, scannable web page.

---

## 2. Target Users

1. **Busy Software Engineers & AI Practitioners:** Want to scan what happened in AI/dev tooling in under 30 seconds, filter by tool/model name (e.g., `Claude`, `MCP`, `GPT-6.3 Astra`), and copy Markdown summaries to share with their team.
2. **Non-Technical / Senior Readers:** Need high-contrast readability, large clear typography, unmistakable primary actions (inline **Paste a YouTube Link** and **Manage Channel List** tiles right at the top), and effortless topic-based channel discovery without needing to know YouTube `@handles` or `UC...` IDs.

---

## 3. Core Functional Requirements (Must-Have)

| ID | Requirement | Acceptance Criteria |
| :--- | :--- | :--- |
| **CR-01** | **Channel List (No Code Change)** | Tracks at least 5 active AI/dev-tooling YouTube channels (6 seeded by default: Fireship, Theo - t3.gg, AI Explained, Matthew Berman, Matt Wolfe, IndyDevDan). Adding, pausing, or removing channels persists to Supabase via the UI with zero code changes or redeploys. |
| **CR-02** | **Automatic Fetching** | A scheduled n8n Cloud workflow runs automatically every 2 hours, queries active channels from Supabase, reads zero-quota YouTube RSS feeds, deduplicates against stored videos, and summarizes new uploads hands-free. |
| **CR-03** | **Structured AI Summary** | Every summarized video contains: (1) one-sentence TL;DR, (2) 3–5 concise key points, (3) explicitly mentioned tools/models/libraries/products (anti-hallucination grounded), and (4) a normalized topic tag (`AI models`, `AI coding tools`, `MCP`, `frameworks`, `dev tooling`, `other`). |
| **CR-04** | **Digest Page (Newest First)** | Single web page listing summaries newest-first with thumbnail, title, channel name, publish date, TL;DR, key points, clickable tool chips, source badge, and direct link to watch on YouTube. Responsive on desktop and mobile. |
| **CR-05** | **Live Deployment (7+ Days)** | Public URL accessible with zero login wall or paid account (`HTTP 200`). Automated 2-hour n8n schedule keeps Supabase active beyond 7 days (preventing free-tier auto-pause). |
| **CR-06** | **Graceful Failure** | Handles YouTube API quotas (via RSS), missing/throttled captions (automatic fallback to title + description with explicit `From description — no captions` badge), LLM `429` rate limits (multi-model `:free` fallback + auto-retry next run), and DB errors without crashing or showing a blank screen. |

---

## 4. Bonus Features Delivered

| ID | Feature | User Value |
| :--- | :--- | :--- |
| **BF-01** | **Persistent Storage & Deduplication** | `UNIQUE (video_id)` in Supabase PostgreSQL ensures no video is summarized twice, protecting free-tier LLM quota and delivering instant cached responses. |
| **BF-02** | **Search, Filter & Collective Top Tools Bar** | Instant search across titles, TL;DRs, key points, channels, and tools; topic tag filters with counts; channel dropdown; and auto-aggregated **Top tools mentioned** chips. |
| **BF-03** | **Paste a URL (On-Demand)** | Prominent Metro tile on the home page lets anyone paste a YouTube link and get an immediate cached or freshly generated AI summary. |
| **BF-04** | **What Happened Today (Daily Digest)** | Cross-video briefing synthesizing recent videos into a single headline, 2-sentence overview, key highlights, and trending tools. |
| **BF-05** | **Hybrid Live YouTube + AI Channel Discovery** | Inside Manage Channels, users can search any topic or creator name (tech or general) and receive live-verified YouTube channels (`RSS Verified`) for 1-click addition. |
| **BF-06** | **One-Click Copy Summary & Copy Link** | Copies formatted Markdown briefs or video URLs directly to clipboard for sharing in Slack, Discord, or Notion. |

---

## 5. Non-Functional Requirements & Constraints

- **Zero Cost:** 100% free tiers (Vercel Hobby, Supabase Free, OpenRouter `:free` enforced by `isFreeModel()` guard, n8n Cloud 14-day free trial, YouTube RSS/oEmbed).
- **Security & Secret Hygiene:** Public Supabase access is strictly read-only via RLS; writes use server-side secret keys only. No secrets exist in the repository or git history.
- **Accessibility & Visual Design:** Authentic flat Microsoft Metro UI (`0px` corners, high-contrast `#F4F4F4`/`#FFFFFF` surfaces, Cobalt Blue `#0078D7`, Metro Teal `#008272`, Metro Purple `#5C2D91`, YouTube Red `#D13438`, `16px+` body typography) optimized for fast scanning by both engineers and senior readers.
