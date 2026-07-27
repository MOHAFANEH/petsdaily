// Shared payment abstraction. Every method — PayPal, MadfoatCom, MEPS — is
// currently a MOCK adapter that simulates success/fail, so the whole checkout
// can be built and demoed with no real payment credentials. Each adapter
// implements this identical interface, so swapping a mock for the real
// integration later is a drop-in file replacement: the checkout flow, the
// /api/checkout route, and the UI never change.

export type PaymentProviderId = "paypal" | "madfoatcom" | "meps";

export interface PaymentRequest {
  amount: number;
  currency: string; // "JOD"
  orderRef: string;
  // Adapters that can't really transact (all of them, for now) honor this so
  // the failure path is demoable. Real adapters ignore it.
  simulateFailure?: boolean;
}

export interface PaymentResult {
  success: boolean;
  providerRef?: string;
  error?: string;
}

export interface PaymentProvider {
  id: PaymentProviderId;
  // Key into dict.checkout.methods for the display label.
  labelKey: PaymentProviderId;
  // True while this is a stand-in that can't actually move money. Drives the
  // "demo" tag in the UI; flip to false when the real integration lands.
  isMock: boolean;
  pay(request: PaymentRequest): Promise<PaymentResult>;
}
