import type { SupabaseClient } from "@supabase/supabase-js";

export interface CouponRow {
  id: string;
  code: string;
  discount_type: "percentage" | "fixed";
  discount_value: number;
  expires_at: string | null;
  usage_limit: number | null;
  redemption_count: number;
  is_active: boolean;
}

export type CouponFailureReason = "not_found" | "inactive" | "expired" | "limit_reached";

export type CouponLookupResult =
  | { ok: true; coupon: CouponRow; discountAmount: number }
  | { ok: false; reason: CouponFailureReason };

export function computeDiscount(coupon: Pick<CouponRow, "discount_type" | "discount_value">, subtotal: number): number {
  const raw =
    coupon.discount_type === "percentage"
      ? subtotal * (coupon.discount_value / 100)
      : coupon.discount_value;
  // Never let a fixed-JOD or >100% coupon push the order below zero.
  return Math.round(Math.min(raw, subtotal) * 100) / 100;
}

// Shared by the storefront's "preview" endpoint (/api/coupons/apply, called
// on the Apply click) and the checkout route (which re-validates
// independently rather than trusting whatever the client saw at preview
// time — the coupon could expire or hit its limit in between).
export async function lookupCoupon(
  supabase: SupabaseClient,
  code: string,
  subtotal: number
): Promise<CouponLookupResult> {
  const { data, error } = await supabase
    .from("coupons")
    .select("id, code, discount_type, discount_value, expires_at, usage_limit, redemption_count, is_active")
    .eq("code_lower", code.trim().toLowerCase())
    .maybeSingle();

  if (error || !data) return { ok: false, reason: "not_found" };
  const coupon = data as CouponRow;

  if (!coupon.is_active) return { ok: false, reason: "inactive" };
  if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
    return { ok: false, reason: "expired" };
  }
  if (coupon.usage_limit !== null && coupon.redemption_count >= coupon.usage_limit) {
    return { ok: false, reason: "limit_reached" };
  }

  return { ok: true, coupon, discountAmount: computeDiscount(coupon, subtotal) };
}
