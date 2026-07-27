import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/require-admin";

export async function PUT(request: NextRequest) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const body = await request.json();
  const { socialInstagramUrl, socialFacebookUrl } = body;

  if (typeof socialInstagramUrl !== "string" || typeof socialFacebookUrl !== "string") {
    return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
  }

  const updates = [
    { key: "social_instagram_url", value: socialInstagramUrl },
    { key: "social_facebook_url", value: socialFacebookUrl },
  ];

  const { error } = await guard.supabase
    .from("site_settings")
    .upsert(updates.map((u) => ({ ...u, updated_at: new Date().toISOString() })));

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ success: true });
}
