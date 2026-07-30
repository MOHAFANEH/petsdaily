import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Serves the just-placed order back to the confirmation page for BOTH
// logged-in and guest checkouts. A guest has no session to scope an RLS
// policy to, so this reads with the service role and enforces access
// itself:
//   - a registered-customer order: only returned to the session that owns
//     it (auth.uid() === order.user_id)
//   - a guest order (user_id is null): returned to anyone holding the
//     order id — the same "unguessable UUID is the credential" pattern
//     most guest-checkout confirmation pages use, since there's no session
//     to check against. This is deliberately NOT exposed as an RLS policy
//     (a `user_id is null` policy would let anyone list every guest order
//     via the anon key); gating it here, one row at a time, avoids that.
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const admin = createAdminClient();
  const { data: order, error } = await admin
    .from("orders")
    .select(
      "id, user_id, guest_email, items, subtotal, delivery_fee, discount_amount, coupon_code, total, currency, payment_method, status, created_at"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  if (order.user_id !== null) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || user.id !== order.user_id) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
  }

  return NextResponse.json({ order });
}
