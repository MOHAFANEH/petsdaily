import type { PaymentProvider } from "./types";

// MOCK MadfoatCom — DEMO PATH. Placeholder for the Jordan/MENA gateway; its
// real API shape is unknown pending merchant docs/credentials from PetsDaily.
// Simulates success/fail so checkout is demoable now. Replace with the real
// adapter later behind this same interface — no checkout changes needed.
export const mockMadfoatcomProvider: PaymentProvider = {
  id: "madfoatcom",
  labelKey: "madfoatcom",
  isMock: true,
  async pay(request) {
    if (request.simulateFailure) {
      return { success: false, error: "Payment was declined (simulated)." };
    }
    return { success: true, providerRef: `MADFOAT-MOCK-${request.orderRef}` };
  },
};
