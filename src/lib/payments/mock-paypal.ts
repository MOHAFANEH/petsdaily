import type { PaymentProvider } from "./types";

// MOCK PayPal — DEMO PATH. Simulates a PayPal charge without the PayPal SDK
// or any client ID/secret. Swap this file for the real PayPal integration
// (create order -> capture) later; keep the same `id`/`labelKey` and the
// PaymentProvider shape and nothing else in checkout needs to change.
export const mockPaypalProvider: PaymentProvider = {
  id: "paypal",
  labelKey: "paypal",
  isMock: true,
  async pay(request) {
    if (request.simulateFailure) {
      return { success: false, error: "Payment was declined (simulated)." };
    }
    return { success: true, providerRef: `PAYPAL-MOCK-${request.orderRef}` };
  },
};
