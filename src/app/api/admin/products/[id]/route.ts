import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/require-admin";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;
  const { id } = await params;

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

  const { error } = await guard.supabase
    .from("products")
    .update({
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
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ success: true });
}

// Lightweight partial update — used by the product list's active/hidden
// toggle, which shouldn't have to resubmit the whole form.
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;
  const { id } = await params;

  const body = await request.json();
  if (typeof body.isActive !== "boolean") {
    return NextResponse.json({ error: "isActive must be a boolean." }, { status: 400 });
  }

  const { error } = await guard.supabase
    .from("products")
    .update({ is_active: body.isActive, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ success: true });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;
  const { id } = await params;

  const { error } = await guard.supabase.from("products").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ success: true });
}
