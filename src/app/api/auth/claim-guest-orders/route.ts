import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Called (fire-and-forget, idempotent) whenever a customer session loads —
// see AuthStatus.tsx. Attaches any past guest orders placed with this
// account's email to the account itself, so "sign up later with the same
// email" surfaces prior guest orders in their history. Matching on email is
// a deliberate, narrow exception to "guest orders stay guest orders" — it's
// the one case the brief asks to reconcile them.
export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    return NextResponse.json({ claimed: 0 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("orders")
    .update({ user_id: user.id })
    .is("user_id", null)
    .ilike("guest_email", user.email)
    .select("id");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ claimed: data?.length ?? 0 });
}
