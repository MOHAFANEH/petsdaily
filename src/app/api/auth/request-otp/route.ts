import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { otpProvider } from "@/lib/otp";
import { enforceRateLimit } from "@/lib/rate-limit";
import { normalizeJordanPhone } from "@/lib/phone";

// Issuing an OTP moved server-side (it used to be an anon-callable RPC from
// the browser) specifically so it can be rate limited — a limit the client
// can skip isn't a limit. The anon/authenticated EXECUTE grants on
// request_phone_otp/verify_phone_otp are revoked in schema.sql, so this
// service-role path is now the only way to reach them.
function generateCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export async function POST(request: NextRequest) {
  // Two layers: a per-IP cap (stops one host spraying many numbers) and a
  // tighter per-phone cap (stops one number being spammed from a botnet).
  const ipLimited = enforceRateLimit(request, "otp-request-ip", 5, 15 * 60_000);
  if (ipLimited) return ipLimited;

  const { phone: rawPhone } = await request.json();
  if (!rawPhone || typeof rawPhone !== "string") {
    return NextResponse.json({ error: "Missing phone number." }, { status: 400 });
  }
  const phone = normalizeJordanPhone(rawPhone);
  if (!phone) {
    return NextResponse.json({ error: "Enter a valid phone number." }, { status: 400 });
  }

  const phoneLimited = enforceRateLimit(request, "otp-request-phone", 3, 15 * 60_000, phone);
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

  const code = generateCode();
  const { error } = await supabase.rpc("request_phone_otp", { p_phone: phone, p_code: code });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await otpProvider.sendCode(phone, code);

  // The mock provider "delivers" to nowhere, so the UI needs the code back to
  // stay demoable. A real provider sets exposesCodeForDemo false and this
  // stays undefined.
  return NextResponse.json({ devCode: otpProvider.exposesCodeForDemo ? code : undefined });
}
