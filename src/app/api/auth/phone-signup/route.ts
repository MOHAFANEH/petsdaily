import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { enforceRateLimit } from "@/lib/rate-limit";
import { normalizeJordanPhone } from "@/lib/phone";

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
  // Guessing a 6-digit code is only hard if guesses are capped. The RPC also
  // counts attempts per code, but that resets whenever a new code is issued —
  // this limit is per IP and doesn't.
  const ipLimited = enforceRateLimit(request, "otp-verify-ip", 10, 15 * 60_000);
  if (ipLimited) return ipLimited;

  const { phone: rawPhone, code, password } = await request.json();

  if (!rawPhone || !code || !password) {
    return NextResponse.json({ error: "Missing phone, code, or password." }, { status: 400 });
  }
  const phone = normalizeJordanPhone(rawPhone);
  if (!phone) {
    return NextResponse.json({ error: "Enter a valid phone number." }, { status: 400 });
  }

  const phoneLimited = enforceRateLimit(request, "otp-verify-phone", 5, 15 * 60_000, phone);
  if (phoneLimited) return phoneLimited;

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
