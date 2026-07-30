import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/require-admin";
import { restoreStockForOrder } from "@/lib/admin/restore-stock";
import { isOrderStatus } from "@/lib/orders";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;
  const { id } = await params;

  const body = await request.json();
  const { status, adminNote, cancellationReason } = body;

  const updates: Record<string, unknown> = {};

  if (status !== undefined) {
    if (!isOrderStatus(status)) {
      return NextResponse.json({ error: "Invalid order status." }, { status: 400 });
    }
    if (status === "cancelled" && !cancellationReason?.trim()) {
      return NextResponse.json({ error: "A cancellation reason is required." }, { status: 400 });
    }
    updates.status = status;
  }
  if (adminNote !== undefined) {
    if (typeof adminNote !== "string") {
      return NextResponse.json({ error: "Invalid note." }, { status: 400 });
    }
    updates.admin_note = adminNote.trim() || null;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  // Read the current status + items first — the history row needs what it
  // moved from, and a cancellation needs the item snapshot to restore stock.
  const { data: existing, error: readError } = await guard.supabase
    .from("orders")
    .select("status, items")
    .eq("id", id)
    .maybeSingle();

  if (readError) return NextResponse.json({ error: readError.message }, { status: 400 });
  if (!existing) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  const isNewCancellation = updates.status === "cancelled" && existing.status !== "cancelled";
  if (isNewCancellation) {
    updates.cancelled_at = new Date().toISOString();
    updates.cancellation_reason = cancellationReason.trim();
    updates.cancelled_by = guard.admin.email;
  }

  const { error } = await guard.supabase.from("orders").update(updates).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  if (updates.status && updates.status !== existing.status) {
    // Best-effort audit trail — the status change itself already succeeded,
    // so a history write failure shouldn't fail the request.
    const { error: historyError } = await guard.supabase.from("order_status_history").insert({
      order_id: id,
      from_status: existing.status,
      to_status: updates.status,
      changed_by_email: guard.admin.email,
    });
    if (historyError) console.error("Failed to log order status history", historyError);
  }

  if (isNewCancellation) {
    try {
      await restoreStockForOrder(guard.supabase, existing.items ?? []);
    } catch (stockError) {
      console.error("Failed to restore stock after admin cancellation", stockError);
    }
  }

  return NextResponse.json({ success: true });
}
