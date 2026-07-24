import { createBrowserClient } from "@supabase/ssr";

// Cookie name is scoped to "customer" so a future admin-panel Supabase client
// (Phase 5) can use a different cookie name/namespace and never share a
// session with the storefront — a customer login must never satisfy an
// admin auth check, and vice versa.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookieOptions: { name: "sb-petsdaily-customer" } }
  );
}
