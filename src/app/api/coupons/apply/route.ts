import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { lookupCoupon } from "@/lib/coupons";
import { enforceRateLimit } from "@/lib/rate-limit";

// Preview-only: tells the cart/checkout UI what a code would discount so it
// can show the amount before the customer pays. This is NOT the redemption
// path — /api/checkout re-validates and only increments redemption_count
// after payment actually succeeds (see that route's comments).
export async function POST(request: NextRequest) {
  // Coupon codes are guessable; cap attempts so this can't be used to brute
  // force valid codes.
  const limited = enforceRateLimit(request, "coupon-apply", 20, 15 * 60_000);
  if (limited) return limited;

  const { code, subtotal } = await request.json();
  if (!code || typeof code !== "string" || typeof subtotal !== "number") {
    return NextResponse.json({ error: "Missing code or subtotal." }, { status: 400 });
  }

  const supabase = createAdminClient();
  const result = await lookupCoupon(supabase, code, subtotal);

  if (!result.ok) {
    return NextResponse.json({ error: result.reason }, { status: 400 });
  }

  return NextResponse.json({
    code: result.coupon.code,
    discountType: result.coupon.discount_type,
    discountValue: result.coupon.discount_value,
    discountAmount: result.discountAmount,
  });
}
