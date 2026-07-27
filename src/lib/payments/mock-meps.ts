import type { PaymentProvider } from "./types";

// MOCK MEPS eCom — DEMO PATH. Placeholder for the MEPS gateway; real API
// shape pending merchant docs/credentials. Simulates success/fail so checkout
// is demoable now. Replace with the real adapter later behind this same
// interface — no checkout changes needed.
export const mockMepsProvider: PaymentProvider = {
  id: "meps",
  labelKey: "meps",
  isMock: true,
  async pay(request) {
    if (request.simulateFailure) {
      return { success: false, error: "Payment was declined (simulated)." };
    }
    return { success: true, providerRef: `MEPS-MOCK-${request.orderRef}` };
  },
};
