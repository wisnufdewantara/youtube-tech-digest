import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const required = process.env.ADMIN_PASSCODE?.trim();
  if (required) {
    const provided = req.headers.get("x-admin-passcode")?.trim();
    if (provided !== required) {
      return NextResponse.json(
        { error: "Invalid or missing admin passcode." },
        { status: 401 }
      );
    }
  }

  const webhookUrl = process.env.N8N_FETCH_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    return NextResponse.json(
      {
        error:
          "N8N_FETCH_WEBHOOK_URL is not configured. Automatic fetching still runs on n8n schedule every 2 hours.",
      },
      { status: 503 }
    );
  }

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    const secret = process.env.N8N_WEBHOOK_SECRET?.trim();
    if (secret) headers["X-Webhook-Secret"] = secret;

    const res = await fetch(webhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({ triggered_from: "ui_manual_sync" }),
      signal: AbortSignal.timeout(55000),
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      return NextResponse.json(
        { error: `n8n webhook returned HTTP ${res.status}: ${txt.slice(0, 200)}` },
        { status: 502 }
      );
    }

    const result = await res.json().catch(() => ({ ok: true }));
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to reach n8n fetch webhook.",
      },
      { status: 502 }
    );
  }
}
