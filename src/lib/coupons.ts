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
  eligibility: "anyone" | "first_order" | "inactive";
  inactive_days: number | null;
}

export type CouponFailureReason =
  | "not_found"
  | "inactive"
  | "expired"
  | "limit_reached"
  | "not_eligible";

export type CouponLookupResult =
  | { ok: true; coupon: CouponRow; discountAmount: number }
  | { ok: false; reason: CouponFailureReason };

// Identifies whoever's trying to redeem the code, so eligibility rules can
// look up their order history. A logged-in customer has userId; a guest
// (not yet an account) is identified by the email they typed at checkout —
// which may not be known yet at preview time on the cart page, hence both
// being optional.
export interface CouponIdentity {
  userId?: string | null;
  guestEmail?: string | null;
}

export function computeDiscount(coupon: Pick<CouponRow, "discount_type" | "discount_value">, subtotal: number): number {
  const raw =
    coupon.discount_type === "percentage"
      ? subtotal * (coupon.discount_value / 100)
      : coupon.discount_value;
  // Never let a fixed-JOD or >100% coupon push the order below zero.
  return Math.round(Math.min(raw, subtotal) * 100) / 100;
}

async function meetsEligibility(
  supabase: SupabaseClient,
  coupon: Pick<CouponRow, "eligibility" | "inactive_days">,
  identity: CouponIdentity
): Promise<boolean> {
  if (coupon.eligibility === "anyone") return true;

  // Neither identity is known (e.g. a guest previewing before typing their
  // email) — can't verify, so don't claim eligibility.
  if (!identity.userId && !identity.guestEmail) return false;

  const query = supabase.from("orders").select("created_at").order("created_at", { ascending: false }).limit(1);
  const { data } = identity.userId
    ? await query.eq("user_id", identity.userId)
    : await query.eq("guest_email", identity.guestEmail as string);

  const lastOrderAt = data?.[0]?.created_at ?? null;

  if (coupon.eligibility === "first_order") return lastOrderAt === null;

  // 'inactive': no order in the configured window — never having ordered
  // at all counts as inactive too.
  if (lastOrderAt === null) return true;
  const days = coupon.inactive_days ?? 30;
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return new Date(lastOrderAt).getTime() < cutoff;
}

// Shared by the storefront's "preview" endpoint (/api/coupons/apply, called
// on the Apply click) and the checkout route (which re-validates
// independently rather than trusting whatever the client saw at preview
// time — the coupon could expire, hit its limit, or the customer could stop
// qualifying for an eligibility rule in between).
export async function lookupCoupon(
  supabase: SupabaseClient,
  code: string,
  subtotal: number,
  identity: CouponIdentity = {}
): Promise<CouponLookupResult> {
  const { data, error } = await supabase
    .from("coupons")
    .select(
      "id, code, discount_type, discount_value, expires_at, usage_limit, redemption_count, is_active, eligibility, inactive_days"
    )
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
  if (!(await meetsEligibility(supabase, coupon, identity))) {
    return { ok: false, reason: "not_eligible" };
  }

  return { ok: true, coupon, discountAmount: computeDiscount(coupon, subtotal) };
}
