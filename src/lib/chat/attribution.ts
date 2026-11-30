import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// A product in an order counts as a chat sale when the customer clicked
// "Add to cart" on that product's card in the chat (recorded by
// /api/chat/cart-add) within this many days before ordering. A product the
// chat only mentioned, then added from the shop or product page, doesn't
// count.
export const CHAT_SALE_WINDOW_DAYS = 7;

const UUID_RE = /^[0-9a-f-]{36}$/i;

interface OrderItem {
  productSlug: string;
  price: number;
  quantity: number;
}

// Called by /api/checkout after a logged-in customer's order is saved (the
// chat is for logged-in customers only, so guest orders can't come from
// it). Matches on the customer's account, so it works across devices and
// browser sessions. Never throws: a failure here must not affect the order.
export async function recordChatSales(
  admin: SupabaseClient,
  order: { id: string; userId: string; items: OrderItem[] }
): Promise<void> {
  try {
    const slugs = [...new Set(order.items.map((item) => item.productSlug))];
    if (slugs.length === 0 || !UUID_RE.test(order.userId)) return;

    const since = new Date(Date.now() - CHAT_SALE_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
    const { data: adds, error: addsError } = await admin
      .from("chat_cart_adds")
      .select("conversation_id, product_slug, created_at")
      .eq("user_id", order.userId)
      .in("product_slug", slugs)
      .gte("created_at", since)
      .order("created_at", { ascending: false });
    if (addsError) throw addsError;
    if (!adds?.length) return;

    // Credit each ordered product to its most recent chat add-to-cart.
    const rows = order.items.flatMap((item) => {
      const source = adds.find((add) => add.product_slug === item.productSlug);
      if (!source) return [];
      return [
        {
          order_id: order.id,
          conversation_id: source.conversation_id,
          product_slug: item.productSlug,
          quantity: item.quantity,
          revenue: Math.round(item.price * item.quantity * 100) / 100,
          added_to_cart_at: source.created_at,
        },
      ];
    });
    if (rows.length === 0) return;

    const { error } = await admin
      .from("chat_sales")
      .upsert(rows, { onConflict: "order_id,product_slug", ignoreDuplicates: true });
    if (error) throw error;
  } catch (error) {
    console.error("[chat] recording chat sales failed", error);
  }
}
