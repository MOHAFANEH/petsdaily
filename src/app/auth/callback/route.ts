import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Shared landing point for anything that hands back a PKCE `code`:
// Google/Facebook OAuth and the "forgot password" email link both redirect
// here (configured as the Site URL / redirect URL in the Supabase dashboard),
// then we forward the user to `next` — usually a bare, non-locale path so
// proxy.ts's locale-detection redirect picks a locale for them.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/auth/error`);
}
