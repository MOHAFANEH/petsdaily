import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Admin-session server client — cookie name "sb-petsdaily-admin", separate
// from the customer session ("sb-petsdaily-customer"). This is still the
// regular anon-key client (normal RLS-scoped auth), NOT the service-role
// client (see supabase/admin.ts) — it only identifies WHO is logged into
// the admin panel. Whether they're actually allowed to act as an admin is a
// separate check against the admin_users table (see lib/admin/auth.ts).
export async function createAdminSessionClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: { name: "sb-petsdaily-admin" },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Called from a Server Component; harmless, proxy.ts refreshes.
          }
        },
      },
    }
  );
}
