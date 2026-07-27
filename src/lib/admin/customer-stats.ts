import type { User } from "@supabase/supabase-js";

export interface OrderRow {
  user_id: string;
  subtotal: number;
  created_at: string;
  delivery_city: string;
  delivery_address: string;
}

export interface CustomerStats {
  totalSpent: number;
  orderCount: number;
  lastOrderDate: string | null;
  location: string | null;
}

// A user's "location" is derived from checkout, never asked at signup —
// their most recent delivery address, shown as city (falls back to the
// street address if city is somehow blank).
export function computeCustomerStats(userId: string, orders: OrderRow[]): CustomerStats {
  const own = orders
    .filter((order) => order.user_id === userId)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return {
    totalSpent: own.reduce((sum, order) => sum + Number(order.subtotal), 0),
    orderCount: own.length,
    lastOrderDate: own[0]?.created_at ?? null,
    location: own[0]?.delivery_city || own[0]?.delivery_address || null,
  };
}

// Signup source: the mock Facebook adapter stamps a distinguishing
// user_metadata.provider ("facebook-mock") since it otherwise looks just
// like a normal email user; real Google OAuth shows up in app_metadata.
export function signupSource(user: User): string {
  if (user.user_metadata?.provider === "facebook-mock") return "Facebook (demo)";
  const provider = user.app_metadata?.provider;
  if (provider === "google") return "Google";
  if (provider === "phone" || user.phone) return "Phone";
  return "Email";
}
