import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/require-admin";

export async function PUT(request: NextRequest) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const body = await request.json();
  const {
    socialInstagramUrl,
    socialFacebookUrl,
    deliveryMode,
    deliveryThreshold,
    deliveryFlatFee,
    orderCancellationWindowMinutes,
  } = body;

  if (typeof socialInstagramUrl !== "string" || typeof socialFacebookUrl !== "string") {
    return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
  }
  if (!["always_free", "free_above_threshold", "flat_fee"].includes(deliveryMode)) {
    return NextResponse.json({ error: "Invalid delivery mode." }, { status: 400 });
  }
  const threshold = Number(deliveryThreshold);
  const flatFee = Number(deliveryFlatFee);
  const cancellationWindow = Number(orderCancellationWindowMinutes);
  if (!Number.isFinite(threshold) || threshold < 0) {
    return NextResponse.json({ error: "Invalid delivery threshold." }, { status: 400 });
  }
  if (!Number.isFinite(flatFee) || flatFee < 0) {
    return NextResponse.json({ error: "Invalid delivery fee." }, { status: 400 });
  }
  if (!Number.isFinite(cancellationWindow) || cancellationWindow < 0) {
    return NextResponse.json({ error: "Invalid cancellation window." }, { status: 400 });
  }

  const updates = [
    { key: "social_instagram_url", value: socialInstagramUrl },
    { key: "social_facebook_url", value: socialFacebookUrl },
    { key: "delivery_mode", value: deliveryMode },
    { key: "delivery_threshold", value: String(threshold) },
    { key: "delivery_flat_fee", value: String(flatFee) },
    { key: "order_cancellation_window_minutes", value: String(cancellationWindow) },
  ];

  const { error } = await guard.supabase
    .from("site_settings")
    .upsert(updates.map((u) => ({ ...u, updated_at: new Date().toISOString() })));

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ success: true });
}
