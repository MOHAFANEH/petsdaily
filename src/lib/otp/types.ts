// Swappable like the payment-gateway adapters: a real SMS vendor (Twilio,
// Unifonic, etc.) isn't chosen yet, so everything is built against this
// interface and a mock adapter. Dropping in a real provider later means
// writing one more file that implements OtpProvider — no changes to the
// signup flow, the RPC functions, or the phone-signup route.
export interface OtpProvider {
  name: string;
  // True for adapters that can't actually deliver an SMS (the mock) — the UI
  // may choose to surface the code directly for demoing the flow.
  exposesCodeForDemo: boolean;
  sendCode(phone: string, code: string): Promise<void>;
}
