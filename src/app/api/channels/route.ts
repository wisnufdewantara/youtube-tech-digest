import { NextRequest, NextResponse } from "next/server";
import { getAdminSupabase, getPublicSupabase } from "@/lib/supabase";
import { resolveYouTubeChannel } from "@/lib/youtube";

export const dynamic = "force-dynamic";

function checkAdminPasscode(req: NextRequest): string | null {
  const required = process.env.ADMIN_PASSCODE?.trim();
  if (!required) return null;
  const provided = req.headers.get("x-admin-passcode")?.trim();
  if (provided !== required) {
    return "Invalid or missing admin passcode.";
  }
  return null;
}

export async function GET() {
  const client = getPublicSupabase();
  if (!client) {
    return NextResponse.json(
      { error: "Supabase is not configured yet.", channels: [] },
      { status: 503 }
    );
  }

  const { data, error } = await client
    .from("channels")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ channels: data ?? [] });
}

export async function POST(req: NextRequest) {
  const authErr = checkAdminPasscode(req);
  if (authErr) return NextResponse.json({ error: authErr }, { status: 401 });

  const admin = getAdminSupabase();
  if (!admin) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server." },
      { status: 503 }
    );
  }

  try {
    const body = (await req.json()) as {
      input?: string;
      category?: string;
    };
    const input = body.input?.trim() || "";
    const category = body.category?.trim() || "AI & Dev Tooling";

    const resolved = await resolveYouTubeChannel(input);

    const { data, error } = await admin
      .from("channels")
      .upsert(
        {
          channel_id: resolved.channel_id,
          name: resolved.name,
          handle: resolved.handle,
          category,
          is_active: true,
        },
        { onConflict: "channel_id" }
      )
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ channel: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to resolve and add YouTube channel.",
      },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const authErr = checkAdminPasscode(req);
  if (authErr) return NextResponse.json({ error: authErr }, { status: 401 });

  const admin = getAdminSupabase();
  if (!admin) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server." },
      { status: 503 }
    );
  }

  const body = (await req.json()) as { id?: string; is_active?: boolean };
  if (!body.id || typeof body.is_active !== "boolean") {
    return NextResponse.json(
      { error: "Channel id and boolean is_active are required." },
      { status: 400 }
    );
  }

  const { data, error } = await admin
    .from("channels")
    .update({ is_active: body.is_active })
    .eq("id", body.id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ channel: data });
}

export async function DELETE(req: NextRequest) {
  const authErr = checkAdminPasscode(req);
  if (authErr) return NextResponse.json({ error: authErr }, { status: 401 });

  const admin = getAdminSupabase();
  if (!admin) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server." },
      { status: 503 }
    );
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json(
      { error: "Query parameter ?id=<channel_uuid> is required." },
      { status: 400 }
    );
  }

  const { error } = await admin.from("channels").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ deleted: true, id });
}
