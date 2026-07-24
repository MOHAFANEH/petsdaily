import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Create a fresh client per request — never share across requests/renders.
// Matches the browser client's cookie namespace so a session set in one is
// readable by the other; see client.ts for why that name is customer-scoped.
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: { name: "sb-petsdaily-customer" },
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
            // Called from a Server Component, which can't set cookies.
            // Harmless as long as proxy.ts also refreshes the session.
          }
        },
      },
    }
  );
}
