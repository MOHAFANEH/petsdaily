import type { SupabaseClient } from "@supabase/supabase-js";
import { otpProvider } from "@/lib/otp";

function generateCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

// Stores the code via the phone_otp_codes table's SECURITY DEFINER RPC (see
// supabase/schema.sql — the table itself is never directly readable by the
// anon role), then hands it to the configured OtpProvider to "deliver".
// Returns the code back to the caller only when the active provider is the
// mock (exposesCodeForDemo), so the UI can show it for a live demo.
export async function requestPhoneOtp(supabase: SupabaseClient, phone: string) {
  const code = generateCode();

  const { error } = await supabase.rpc("request_phone_otp", {
    p_phone: phone,
    p_code: code,
  });
  if (error) throw error;

  await otpProvider.sendCode(phone, code);

  return { devCode: otpProvider.exposesCodeForDemo ? code : undefined };
}
