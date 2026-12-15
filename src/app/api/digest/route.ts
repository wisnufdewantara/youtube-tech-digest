import { NextResponse } from "next/server";
import { loadDigestData } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await loadDigestData();
  return NextResponse.json(data, { status: 200 });
}
