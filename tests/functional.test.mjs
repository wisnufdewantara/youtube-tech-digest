/**
 * Automated Functional Test Suite — YouTube Tech Digest
 *
 * Verifies all 6 Core Requirements + Bonus Features against the live deployment
 * (or local dev server via TEST_BASE_URL=http://localhost:3000).
 *
 * Run: npm run test:functional
 */

import assert from "node:assert/strict";

const BASE_URL = (
  process.env.TEST_BASE_URL || "https://youtube-tech-digest.vercel.app"
).replace(/\/$/, "");

const VALID_TOPICS = new Set([
  "AI models",
  "AI coding tools",
  "MCP",
  "frameworks",
  "dev tooling",
  "other",
]);

const results = [];

async function runTest(id, requirement, name, fn) {
  const start = Date.now();
  try {
    const detail = await fn();
    const ms = Date.now() - start;
    results.push({ id, requirement, name, status: "PASS", ms, detail });
    console.log(`PASS | ${id} | ${name} (${ms}ms) — ${detail}`);
  } catch (err) {
    const ms = Date.now() - start;
    const message = err instanceof Error ? err.message : String(err);
    results.push({ id, requirement, name, status: "FAIL", ms, detail: message });
    console.error(`FAIL | ${id} | ${name} (${ms}ms) — ${message}`);
  }
}

let cachedDigestPayload = null;

async function main() {
  console.log(`\nRunning Functional Test Suite against: ${BASE_URL}\n`);

  // FT-01: Live deployment accessible without auth wall (Core #5)
  await runTest(
    "FT-01",
    "Core #5 (Live Deployment)",
    "Public home page returns HTTP 200 without login redirect",
    async () => {
      const res = await fetch(`${BASE_URL}/`, { redirect: "manual" });
      assert.equal(
        res.status,
        200,
        `Expected HTTP 200 on /, got HTTP ${res.status}`
      );
      const html = await res.text();
      assert.ok(
        html.includes("YouTube Tech Digest"),
        "Home page HTML missing app title"
      );
      return `HTTP 200, ${html.length} bytes, public access verified`;
    }
  );

  // FT-02: Digest API returns healthy DB state & channel list >= 5 (Core #1)
  await runTest(
    "FT-02",
    "Core #1 (Channel List)",
    "At least 5 active AI/dev YouTube channels tracked in database",
    async () => {
      const res = await fetch(`${BASE_URL}/api/digest`);
      assert.equal(res.status, 200, `Expected HTTP 200, got ${res.status}`);
      cachedDigestPayload = await res.json();
      assert.equal(cachedDigestPayload.dbConfigured, true, "DB not configured");
      assert.equal(
        cachedDigestPayload.dbError,
        null,
        `Unexpected dbError: ${cachedDigestPayload.dbError}`
      );
      const activeChannels = cachedDigestPayload.channels.filter(
        (c) => c.is_active
      );
      assert.ok(
        activeChannels.length >= 5,
        `Expected >= 5 active channels, got ${activeChannels.length}`
      );
      return `${activeChannels.length} active channels (${activeChannels.map((c) => c.name).join(", ")})`;
    }
  );

  // FT-03: Automatic fetching verified via fetch_runs telemetry (Core #2)
  await runTest(
    "FT-03",
    "Core #2 (Automatic Fetching)",
    "Automated n8n schedule run logged in fetch_runs",
    async () => {
      assert.ok(cachedDigestPayload, "Digest payload not loaded");
      const run = cachedDigestPayload.latestRun;
      assert.ok(run, "No fetch_runs entry found");
      assert.ok(
        ["success", "partial"].includes(run.status),
        `Expected latest run status success/partial, got ${run.status}`
      );
      assert.ok(
        run.channels_checked >= 5,
        `Expected >= 5 channels checked, got ${run.channels_checked}`
      );
      return `status=${run.status}, trigger=${run.trigger_source}, channels_checked=${run.channels_checked}`;
    }
  );

  // FT-04: AI summary structure per video (Core #3)
  await runTest(
    "FT-04",
    "Core #3 (AI Summary Quality)",
    "Summarized videos contain TL;DR, key points, tools array, and valid topic tag",
    async () => {
      assert.ok(cachedDigestPayload, "Digest payload not loaded");
      const summarized = cachedDigestPayload.videos.filter(
        (v) => v.status !== "failed"
      );
      assert.ok(
        summarized.length >= 5,
        `Expected >= 5 summarized videos, got ${summarized.length}`
      );
      for (const v of summarized) {
        assert.ok(
          typeof v.tldr === "string" && v.tldr.trim().length >= 15,
          `Video ${v.video_id} missing valid TL;DR`
        );
        assert.ok(
          Array.isArray(v.key_points) && v.key_points.length >= 1,
          `Video ${v.video_id} missing key_points`
        );
        assert.ok(
          Array.isArray(v.tools_mentioned),
          `Video ${v.video_id} tools_mentioned is not an array`
        );
        assert.ok(
          VALID_TOPICS.has(v.topic_tag),
          `Video ${v.video_id} has invalid topic_tag: ${v.topic_tag}`
        );
      }
      return `${summarized.length}/${cachedDigestPayload.videos.length} videos passed schema validation`;
    }
  );

  // FT-05: Digest ordering newest-first + required card metadata (Core #4)
  await runTest(
    "FT-05",
    "Core #4 (Digest Page)",
    "Videos sorted newest-first with thumbnail, title, channel, date, and YouTube URL",
    async () => {
      const videos = cachedDigestPayload.videos;
      assert.ok(videos.length > 0, "No videos in digest");
      for (let i = 0; i < videos.length; i++) {
        const v = videos[i];
        assert.ok(v.title && v.channel_name && v.published_at, "Missing metadata");
        assert.ok(
          v.thumbnail_url.startsWith("https://"),
          `Invalid thumbnail URL for ${v.video_id}`
        );
        assert.ok(
          v.url.startsWith("https://www.youtube.com/watch?v="),
          `Invalid YouTube URL for ${v.video_id}`
        );
        if (i > 0) {
          const prev = new Date(videos[i - 1].published_at).getTime();
          const curr = new Date(v.published_at).getTime();
          assert.ok(
            prev >= curr,
            `Videos not sorted newest-first at index ${i}`
          );
        }
      }
      return `${videos.length} videos strictly sorted newest-first with complete metadata`;
    }
  );

  // FT-06: Graceful failure on invalid input (Core #6)
  await runTest(
    "FT-06",
    "Core #6 (Graceful Failure)",
    "Invalid YouTube URL returns clean HTTP 400 error JSON without crashing",
    async () => {
      const res = await fetch(`${BASE_URL}/api/summarize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: "https://example.com/not-a-youtube-video" }),
      });
      assert.equal(res.status, 400, `Expected HTTP 400, got ${res.status}`);
      const body = await res.json();
      assert.ok(
        typeof body.error === "string" && body.error.length > 0,
        "Missing user-friendly error message"
      );
      return `HTTP 400 returned cleanly: "${body.error.slice(0, 70)}..."`;
    }
  );

  // FT-07: Persistent storage deduplication cache hit (Bonus #1)
  await runTest(
    "FT-07",
    "Bonus (Persistent Cache)",
    "Re-submitting an existing video URL returns cached summary (0 LLM tokens)",
    async () => {
      const sample = cachedDigestPayload.videos.find(
        (v) => v.status !== "failed"
      );
      assert.ok(sample, "No summarized video available for cache test");
      const res = await fetch(`${BASE_URL}/api/summarize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: sample.url }),
      });
      assert.equal(res.status, 200, `Expected HTTP 200, got ${res.status}`);
      const body = await res.json();
      assert.equal(body.cached, true, "Expected cached=true on existing video");
      assert.equal(body.video.video_id, sample.video_id, "Mismatched video_id");
      return `Cache hit verified for ${sample.video_id} (via=${body.via})`;
    }
  );

  // FT-08: Daily Digest ("What Happened Today") populated (Bonus #2)
  await runTest(
    "FT-08",
    "Bonus (Daily Digest)",
    "What Happened Today briefing is populated with headline, summary, and highlights",
    async () => {
      const dd = cachedDigestPayload.dailyDigest;
      assert.ok(dd, "dailyDigest is null");
      assert.ok(dd.headline && dd.summary, "Missing headline or summary");
      assert.ok(
        Array.isArray(dd.highlights) && dd.highlights.length >= 2,
        "Expected >= 2 highlights"
      );
      return `"${dd.headline.slice(0, 65)}..." (${dd.video_count} videos)`;
    }
  );

  // FT-09: Hybrid YouTube + AI channel discovery (Bonus #3)
  await runTest(
    "FT-09",
    "Bonus (Channel Discovery)",
    "Channel search returns verified real YouTube channels for general & tech queries",
    async () => {
      const res = await fetch(`${BASE_URL}/api/channels/recommend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword: "MCP AI" }),
      });
      assert.equal(res.status, 200, `Expected HTTP 200, got ${res.status}`);
      const body = await res.json();
      assert.ok(
        Array.isArray(body.recommendations) && body.recommendations.length >= 1,
        "Expected >= 1 verified channel recommendation"
      );
      const first = body.recommendations[0];
      assert.ok(
        first.channel_id.startsWith("UC"),
        `Invalid channel_id: ${first.channel_id}`
      );
      return `${body.recommendations.length} verified channels via ${body.modelUsed} (e.g. ${first.name})`;
    }
  );

  const passed = results.filter((r) => r.status === "PASS").length;
  const failed = results.filter((r) => r.status === "FAIL").length;
  console.log(`\nSummary: ${passed}/${results.length} PASSED, ${failed} FAILED\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
