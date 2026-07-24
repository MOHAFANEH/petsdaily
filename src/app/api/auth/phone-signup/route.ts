import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Verifies the OTP and creates the account in one server-side step (rather
// than trusting a client-side "already verified" flag), then returns success
// so the browser can sign in normally with supabase.auth.signInWithPassword.
//
// Needs SUPABASE_SERVICE_ROLE_KEY: Supabase's native phone auth requires a
// real SMS provider configured in the dashboard before signUp({ phone })
// will do anything, and we don't have one yet. So verification runs through
// our own mock-backed OTP tables/RPCs (no service role needed for that part
// — see supabase/schema.sql), and only this last step — creating a
// phone-confirmed user directly — needs the admin API.
export async function POST(request: NextRequest) {
  const { phone, code, password } = await request.json();

  if (!phone || !code || !password) {
    return NextResponse.json({ error: "Missing phone, code, or password." }, { status: 400 });
  }

  let supabase;
  try {
    supabase = createAdminClient();
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Server misconfigured." },
      { status: 500 }
    );
  }

  const { data: verified, error: verifyError } = await supabase.rpc("verify_phone_otp", {
    p_phone: phone,
    p_code: code,
  });

  if (verifyError) {
    return NextResponse.json({ error: verifyError.message }, { status: 500 });
  }
  if (!verified) {
    return NextResponse.json({ error: "Invalid or expired code." }, { status: 400 });
  }

  const { error: createError } = await supabase.auth.admin.createUser({
    phone,
    password,
    phone_confirm: true,
  });

  if (createError) {
    return NextResponse.json({ error: createError.message }, { status: 400 });
  }

  return NextResponse.json({ success: true });
}
