import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/require-admin";

export async function POST(request: NextRequest) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const body = await request.json();
  const {
    slug,
    nameEn,
    nameAr,
    descriptionEn,
    descriptionAr,
    price,
    discountPrice,
    categorySlug,
    sku,
    stock,
    lowStockThreshold,
    imageUrl,
    isActive,
  } = body;

  if (!slug || !nameEn || !nameAr || !descriptionEn || !descriptionAr || !categorySlug) {
    return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
  }
  const priceNum = Number(price);
  if (!Number.isFinite(priceNum) || priceNum < 0) {
    return NextResponse.json({ error: "Invalid price." }, { status: 400 });
  }
  const discountPriceNum =
    discountPrice === "" || discountPrice === null || discountPrice === undefined
      ? null
      : Number(discountPrice);
  if (discountPriceNum !== null) {
    if (!Number.isFinite(discountPriceNum) || discountPriceNum < 0) {
      return NextResponse.json({ error: "Invalid discount price." }, { status: 400 });
    }
    if (discountPriceNum >= priceNum) {
      return NextResponse.json(
        { error: "Discount price must be lower than the regular price." },
        { status: 400 }
      );
    }
  }
  const stockNum = Number(stock) || 0;
  const lowStockNum = Number(lowStockThreshold) || 5;
  if (stockNum < 0 || lowStockNum < 0) {
    return NextResponse.json({ error: "Stock and low-stock threshold must not be negative." }, { status: 400 });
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
      discount_price: discountPriceNum,
      category_slug: categorySlug,
      sku: sku || null,
      stock: stockNum,
      low_stock_threshold: lowStockNum,
      image_url: imageUrl || null,
      is_active: isActive !== false,
    })
    .select("id")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ id: data.id });
}
