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
  const { code, discountType, discountValue, expiresAt, usageLimit, isActive, eligibility, inactiveDays } = body;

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
  if (!["anyone", "first_order", "inactive"].includes(eligibility)) {
    return NextResponse.json({ error: "Invalid eligibility." }, { status: 400 });
  }
  let inactiveDaysValue: number | null = null;
  if (eligibility === "inactive") {
    inactiveDaysValue = Number(inactiveDays);
    if (!Number.isFinite(inactiveDaysValue) || inactiveDaysValue < 1) {
      return NextResponse.json({ error: "Enter how many days of inactivity qualify." }, { status: 400 });
    }
  }

  const { error } = await guard.supabase
    .from("coupons")
    .update({
      code: code.trim(),
      discount_type: discountType,
      discount_value: value,
      expires_at: expiresAt || null,
      usage_limit: limit,
      is_active: isActive !== false,
      eligibility,
      inactive_days: inactiveDaysValue,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    const message = error.message.includes("unique") ? "A coupon with this code already exists." : error.message;
    return NextResponse.json({ error: message }, { status: 400 });
  }
  return NextResponse.json({ success: true });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;
  const { id } = await params;

  const { error } = await guard.supabase.from("coupons").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ success: true });
}
