import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  MOCK_FACEBOOK_PASSWORD,
  MOCK_FACEBOOK_PROFILE,
} from "@/lib/auth/mock-facebook";

// DEMO ONLY — see src/lib/auth/mock-facebook.ts for the swap-to-real steps.
//
// Simulates the server side of a successful Facebook OAuth callback:
// ensures a Supabase user exists for the fixed fake profile (creating it the
// first time via the service-role admin API, with the profile stored in
// user_metadata exactly like a real OAuth provider would), then hands the
// browser a fixed password so it can establish a normal session via
// signInWithPassword. No real Facebook provider config is touched.
export async function POST(request: NextRequest) {
  // Hands back a working password for the demo account, so it shouldn't be
  // freely spammable even though the account is fake.
  const limited = enforceRateLimit(request, "mock-facebook", 10, 15 * 60_000);
  if (limited) return limited;

  let supabase;
  try {
    supabase = createAdminClient();
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Server misconfigured." },
      { status: 500 }
    );
  }

  const { email, fullName, avatarUrl } = MOCK_FACEBOOK_PROFILE;

  // Create the demo user on first login; ignore "already registered" after.
  const { error: createError } = await supabase.auth.admin.createUser({
    email,
    password: MOCK_FACEBOOK_PASSWORD,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
      avatar_url: avatarUrl,
      provider: "facebook-mock",
    },
  });

  if (createError && !/already|registered|exists/i.test(createError.message)) {
    return NextResponse.json({ error: createError.message }, { status: 400 });
  }

  return NextResponse.json({ email, password: MOCK_FACEBOOK_PASSWORD });
}
