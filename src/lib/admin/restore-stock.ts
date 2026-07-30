import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { OrderItem } from "@/lib/orders";

// Mirrors the decrement in /api/checkout/route.ts — restores whatever an
// order's item snapshot says was taken, regardless of what the product's
// current stock happens to be now (an admin may have already adjusted it
// manually in between; this still adds back exactly what this order took).
export async function restoreStockForOrder(admin: SupabaseClient, items: OrderItem[]): Promise<void> {
  for (const item of items) {
    const { data: product } = await admin
      .from("products")
      .select("id, stock")
      .eq("slug", item.productSlug)
      .maybeSingle();
    if (!product) continue;

    await admin
      .from("products")
      .update({ stock: product.stock + item.quantity })
      .eq("id", product.id);
  }
}
