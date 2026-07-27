import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/require-admin";

export async function POST(request: NextRequest) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const body = await request.json();
  const { slug, nameEn, nameAr, emoji, sortOrder } = body;

  if (!slug || !nameEn || !nameAr || !emoji) {
    return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
  }

  const { error } = await guard.supabase.from("categories").insert({
    slug,
    name_en: nameEn,
    name_ar: nameAr,
    emoji,
    sort_order: Number(sortOrder) || 0,
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ success: true });
}
