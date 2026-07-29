import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/require-admin";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;
  const { slug } = await params;

  const body = await request.json();
  const { titleEn, titleAr, bodyEn, bodyAr } = body;

  if (!titleEn || !titleAr || !bodyEn || !bodyAr) {
    return NextResponse.json({ error: "All title and body fields are required." }, { status: 400 });
  }

  const { error } = await guard.supabase
    .from("legal_pages")
    .update({
      title_en: titleEn,
      title_ar: titleAr,
      body_en: bodyEn,
      body_ar: bodyAr,
      updated_at: new Date().toISOString(),
    })
    .eq("slug", slug);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ success: true });
}
