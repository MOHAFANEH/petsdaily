import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { resolveChatIdentity } from "@/lib/chat/identity";
import { findConversation } from "@/lib/chat/store";

const UUID_RE = /^[0-9a-f-]{36}$/i;
const SLUG_RE = /^[a-z0-9-]{1,120}$/;

// POST /api/chat/cart-add { conversationId, productSlug } — records that the
// customer clicked "Add to cart" on a chat product card. Checkout credits a
// chat sale only for products added this way (src/lib/chat/attribution.ts).
// Accepted only for the customer's own conversation, and only for a product
// that conversation actually showed as a card.
export async function POST(request: NextRequest) {
  const identity = await resolveChatIdentity();
  if (!identity) return NextResponse.json({ error: "login_required" }, { status: 401 });

  const limit = rateLimit(`chat-cart-add:${identity.key}`, 60, 60 * 60 * 1000);
  if (!limit.allowed) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const body = (await request.json().catch(() => null)) as { conversationId?: unknown; productSlug?: unknown } | null;
  const conversationId = body?.conversationId;
  const productSlug = body?.productSlug;
  if (typeof conversationId !== "string" || !UUID_RE.test(conversationId)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  if (typeof productSlug !== "string" || !SLUG_RE.test(productSlug)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const conversation = await findConversation(identity, conversationId);
  if (!conversation) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const admin = createAdminClient();
  const { count } = await admin
    .from("chat_messages")
    .select("id", { count: "exact", head: true })
    .eq("conversation_id", conversationId)
    .eq("role", "assistant")
    .contains("product_slugs", [productSlug]);
  if (!count) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const { error } = await admin.from("chat_cart_adds").insert({
    user_id: identity.userId,
    conversation_id: conversationId,
    product_slug: productSlug,
  });
  if (error) {
    console.error("[chat] recording chat add-to-cart failed", error);
    return NextResponse.json({ error: "unavailable" }, { status: 500 });
  }
  return new NextResponse(null, { status: 204 });
}
