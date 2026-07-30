import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/require-admin";

export async function POST(request: NextRequest) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const body = await request.json();
  const { code, discountType, discountValue, expiresAt, usageLimit, isActive } = body;

  if (!code || typeof code !== "string") {
    return NextResponse.json({ error: "Code is required." }, { status: 400 });
  }
  if (discountType !== "percentage" && discountType !== "fixed") {
    return NextResponse.json({ error: "Invalid discount type." }, { status: 400 });
  }
  const value = Number(discountValue);
  if (!Number.isFinite(value) || value <= 0) {
    return NextResponse.json({ error: "Invalid discount value." }, { status: 400 });
  }
  if (discountType === "percentage" && value > 100) {
    return NextResponse.json({ error: "A percentage discount can't exceed 100." }, { status: 400 });
  }
  const limit = usageLimit === "" || usageLimit === null || usageLimit === undefined ? null : Number(usageLimit);
  if (limit !== null && (!Number.isFinite(limit) || limit < 1)) {
    return NextResponse.json({ error: "Invalid usage limit." }, { status: 400 });
  }

  const { data, error } = await guard.supabase
    .from("coupons")
    .insert({
      code: code.trim(),
      discount_type: discountType,
      discount_value: value,
      expires_at: expiresAt || null,
      usage_limit: limit,
      is_active: isActive !== false,
    })
    .select("id")
    .single();

  if (error) {
    const message = error.message.includes("unique") ? "A coupon with this code already exists." : error.message;
    return NextResponse.json({ error: message }, { status: 400 });
  }
  return NextResponse.json({ id: data.id });
}
