// Calls our own rate-limited endpoint rather than the Supabase RPC directly.
// The RPC's anon EXECUTE grant is revoked (see supabase/schema.sql), so the
// browser genuinely cannot bypass the limit by calling Supabase itself.
export async function requestPhoneOtp(phone: string) {
  const res = await fetch("/api/auth/request-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? "Could not send the code.");
  }

  const data = await res.json();
  return { devCode: data.devCode as string | undefined };
}
