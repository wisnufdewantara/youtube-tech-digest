# User Guide — YouTube Tech Digest

Welcome to **YouTube Tech Digest**! This guide walks you through every feature of the web app in plain, simple steps.

- **Open the Live App:** https://youtube-tech-digest.vercel.app

---

## 1. Reading the Latest Video Summaries

When you open the page, the newest video summaries appear at the top. Each card gives you everything you need in under 10 seconds:

1. **Topic Badge** (top left, e.g., `AI models`, `AI coding tools`, `MCP`) — click any badge to filter all videos in that topic.
2. **Source Badge** — shows whether the summary used the video's **Full Transcript** or fell back to **From description — no captions** (when YouTube captions were unavailable).
3. **TL;DR Box** — a single sentence explaining what the video is about.
4. **Key Points** — 3 to 5 short bullet takeaways.
5. **Tools / Models Chips** — click any tool chip (for example `Claude` or `Apify MCP`) to immediately find all videos mentioning it.
6. **Action Buttons** (bottom right):
   - **Copy Summary** — copies a neatly formatted Markdown brief to your clipboard (great for Slack, WhatsApp, or Notion).
   - **Copy Link** — copies the YouTube URL.
   - **Watch on YouTube** — opens the video directly on YouTube.

---

## 2. Summarizing Any YouTube Video On Demand

Look at the big **blue tile** at the top-left of the page (**Summarize Any YouTube Video**):

1. Copy any YouTube video link (supports `youtube.com/watch?v=...`, `youtu.be/...`, `youtube.com/shorts/...`, or an 11-character video ID).
2. Paste it into the white input box.
3. Click the red **Summarize Now** button.
4. Within a few seconds, the summary is generated (or loaded instantly if already cached) and added to the feed below!

---

## 3. Finding, Adding, or Removing Channels (No Coding Required)

Look at the **teal tile** at the top-right (**Tracked Channels**) and click **Manage Channel List →**:

### Option A: Discover Channels by Topic or Creator Name (Recommended)
1. Stay on the **AI Recommend by Topic** tab.
2. Type any topic (e.g. `MCP servers`, `AI agents`, `Python`) or creator name (e.g. `Fireship`, `Fitra Eri`), or click one of the **Quick ideas** buttons.
3. Click **Find Channels** — the app searches YouTube live and verifies active RSS feeds (`RSS Verified`).
4. Click **+ Add Channel** on any channel you want to track.

### Option B: Add a Channel Manually
1. Click the **Add Manually (URL / @handle)** tab.
2. Paste a YouTube handle (`@Fireship`), channel URL (`https://www.youtube.com/@t3dotgg`), or `UC...` channel ID.
3. Click **Add Channel**.

### Pausing or Removing a Channel
- Scroll down to **Currently Tracked Channels** inside the modal.
- Click **Active / Paused** to temporarily stop fetching from a channel, or click **Remove** to delete it.
- Changes take effect automatically on the next 2-hour scheduled sync.

---

## 4. Reading "What Happened Today" (Daily Briefing)

The **purple card** near the top combines recent videos into a single 20-second executive briefing with a headline, 2-sentence overview, highlights, and trending tools. Click **Refresh Brief** anytime to regenerate it from the latest videos.

---

## 5. Searching & Filtering

Use the white search panel above the video feed to:
- Type any keyword, channel, or tool name in the search box.
- Filter by a specific **Channel** using the dropdown.
- Click a **Topic** button (`AI models`, `AI coding tools`, `MCP`, etc.).
- Click any chip in **Top tools mentioned** to view all videos discussing that tool.
- Click **Clear Filters** to return to the full feed.

---

## 6. Understanding the Status Bar

The slim status bar below the top tiles shows live health from the automated 2-hour fetcher:
- **Green (`Auto-fetch pipeline healthy`):** Latest scheduled run succeeded.
- **Orange (`Completed with partial fallbacks`):** Some videos had no captions or hit a temporary limit; the app fell back gracefully and still displays summaries.
- **Red (`Last auto-fetch hit a limit`):** Click the **notices** button to inspect details; failed videos automatically retry on the next scheduled run.
