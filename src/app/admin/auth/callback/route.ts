import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createAdminSessionClient } from "@/lib/supabase/admin-server";

// Admin-only equivalent of /auth/callback — exchanges a PKCE code using the
// ADMIN session client (cookie "sb-petsdaily-admin"), so an admin password
// reset link never touches the customer session. Only used for admin
// "forgot password" right now.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/admin";

  if (code) {
    const supabase = await createAdminSessionClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/admin/login`);
}
