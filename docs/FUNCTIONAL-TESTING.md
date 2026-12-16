# Functional Testing Report — YouTube Tech Digest

This document maps every requirement from the take-home brief to an automated functional test case in [`tests/functional.test.mjs`](../tests/functional.test.mjs) and records the verified execution results.

---

## How to Run the Functional Test Suite

```bash
# Run against the live production deployment (default)
npm run test:functional

# Run against a local dev server
TEST_BASE_URL=http://localhost:3000 npm run test:functional
```

No extra test runner dependencies are required—the suite uses Node.js built-in `assert` and `fetch`.

---

## Test Matrix & Results

- **Target:** `https://youtube-tech-digest.vercel.app` (verified locally & in production)
- **Date:** December 16, 2026
- **Result:** **9 / 9 PASSED (0 FAILED)**

| Test ID | Brief Requirement | Test Case | Expected Result | Verified Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **FT-01** | Core #5 — Live Deployment | Request `GET /` with `redirect: "manual"` | `HTTP 200` with no login wall or redirect; renders app title | `HTTP 200` (213 KB), public access verified | **PASS** |
| **FT-02** | Core #1 — Channel List | Request `GET /api/digest` and inspect `channels` | `dbConfigured: true`, `dbError: null`, ≥ 5 active AI/dev channels | 6 active channels (Fireship, Theo - t3.gg, AI Explained, Matthew Berman, Matt Wolfe, IndyDevDan) | **PASS** |
| **FT-03** | Core #2 — Automatic Fetching | Inspect `latestRun` from `fetch_runs` | Latest automated n8n run logged with `status: success/partial` and ≥ 5 channels checked | `status=success`, `trigger=n8n_schedule`, `channels_checked=6` | **PASS** |
| **FT-04** | Core #3 — AI Summary Structure | Validate every summarized video in `videos` | Each has non-empty 1-sentence `tldr`, `key_points` array, `tools_mentioned` array, and canonical `topic_tag` | `16/16` videos passed full schema validation | **PASS** |
| **FT-05** | Core #4 — Digest Page | Verify ordering & required card fields | Strictly sorted newest-first (`published_at DESC`); valid `thumbnail_url`, `title`, `channel_name`, `published_at`, and YouTube `url` | `16/16` videos strictly sorted newest-first with complete metadata | **PASS** |
| **FT-06** | Core #6 — Graceful Failure | `POST /api/summarize` with invalid non-YouTube URL | Clean `HTTP 400` JSON with clear error message (never crashes or returns 500) | `HTTP 400` returned cleanly with user-friendly message | **PASS** |
| **FT-07** | Bonus — Persistent Storage | `POST /api/summarize` with an already-summarized video URL | Returns `HTTP 200` with `cached: true` (`0` LLM tokens spent) | Cache hit verified (`via=supabase_cache`) | **PASS** |
| **FT-08** | Bonus — Daily Digest | Inspect `dailyDigest` ("What Happened Today") | Populated with `headline`, `summary`, and ≥ 2 `highlights` | Populated across 11 recent videos | **PASS** |
| **FT-09** | Bonus — Hybrid Channel Discovery | `POST /api/channels/recommend` with keyword | Returns ≥ 1 live-verified YouTube channel with valid `UC...` ID | 5 verified channels returned via `youtube_live_search` | **PASS** |

---

## Real Production Defect Caught & Fixed by Functional Testing

During the first run of `npm run test:functional` against production, **FT-04 failed** on n8n-ingested videos:
- **Root Cause:** n8n's `Save Video to Supabase` node serialized `key_points` with `JSON.stringify(...)`, causing PostgreSQL `jsonb` to store a JSON-encoded string (`"[\"...\"]"`) instead of a native JSON array. The frontend loader checked `Array.isArray(v.key_points)` and silently returned `[]`, hiding bullet points on 15 of 16 videos.
- **Fix:** Added a defensive `parseJsonArray()` parser in [`src/lib/supabase.ts`](../src/lib/supabase.ts) (handling both native arrays and JSON-encoded strings for `key_points`, `tools_mentioned`, `error_details`, and `highlights`) and updated [`n8n/01-auto-fetch-digest.json`](../n8n/01-auto-fetch-digest.json) to pass the native array directly.
- **Re-test:** Re-running `npm run test:functional` immediately jumped from `8/9` to **`9/9 PASS`** (`16/16` videos validated).
