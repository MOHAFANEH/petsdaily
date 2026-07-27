import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/require-admin";

export async function POST(request: NextRequest) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const body = await request.json();
  const { slug, nameEn, nameAr, descriptionEn, descriptionAr, price, categorySlug } = body;

  if (!slug || !nameEn || !nameAr || !descriptionEn || !descriptionAr || !categorySlug) {
    return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
  }
  const priceNum = Number(price);
  if (!Number.isFinite(priceNum) || priceNum < 0) {
    return NextResponse.json({ error: "Invalid price." }, { status: 400 });
  }

  const { data, error } = await guard.supabase
    .from("products")
    .insert({
      slug,
      name_en: nameEn,
      name_ar: nameAr,
      description_en: descriptionEn,
      description_ar: descriptionAr,
      price: priceNum,
      category_slug: categorySlug,
    })
    .select("id")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ id: data.id });
}
