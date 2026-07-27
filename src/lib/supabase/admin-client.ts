import { createBrowserClient } from "@supabase/ssr";

// Separate cookie namespace from the customer client (client.ts uses
// "sb-petsdaily-customer") — an admin login must never satisfy a customer
// auth check, or vice versa, even in the same browser/profile.
export function createAdminAuthClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookieOptions: { name: "sb-petsdaily-admin" } }
  );
}
