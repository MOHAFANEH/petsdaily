import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSiteSettings } from "@/lib/site-settings";
import { restoreStockForOrder } from "@/lib/admin/restore-stock";

// Customer self-cancellation — distinct from the admin cancel path
// (/api/admin/orders/[id], which allows any status, requires a reason, and
// has no time window). This one is deliberately narrow: only the order's
// own owner, only while pending/processing, only inside the configurable
// window (site_settings.order_cancellation_window_minutes).
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not logged in." }, { status: 401 });
  }

  const admin = createAdminClient();
  const [{ data: order, error: readError }, settings] = await Promise.all([
    admin
      .from("orders")
      .select("id, user_id, status, items, created_at")
      .eq("id", id)
      .maybeSingle(),
    getSiteSettings(admin),
  ]);

  if (readError || !order || order.user_id !== user.id) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }
  if (order.status !== "pending" && order.status !== "processing") {
    return NextResponse.json({ error: "This order can no longer be cancelled." }, { status: 400 });
  }

  const placedAt = new Date(order.created_at).getTime();
  const windowMs = settings.orderCancellationWindowMinutes * 60_000;
  if (Date.now() - placedAt > windowMs) {
    return NextResponse.json({ error: "The cancellation window has passed." }, { status: 400 });
  }

  const { error: updateError } = await admin
    .from("orders")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      cancellation_reason: "Cancelled by customer",
      cancelled_by: "customer",
    })
    .eq("id", id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  await admin.from("order_status_history").insert({
    order_id: id,
    from_status: order.status,
    to_status: "cancelled",
    changed_by_email: user.email ?? "customer",
  });

  try {
    await restoreStockForOrder(admin, order.items ?? []);
  } catch (error) {
    console.error("Failed to restore stock after customer cancellation", error);
  }

  return NextResponse.json({ success: true });
}
