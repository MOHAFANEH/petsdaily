import { mockMadfoatcomProvider } from "./mock-madfoatcom";
import { mockMepsProvider } from "./mock-meps";
import { mockPaypalProvider } from "./mock-paypal";
import type { PaymentProvider, PaymentProviderId } from "./types";

// The active adapter for each method. Swap any entry for its real
// implementation once credentials/docs arrive — e.g. replace
// `mockPaypalProvider` with `paypalProvider`. Order here is the order shown
// at checkout.
export const paymentProviders: PaymentProvider[] = [
  mockPaypalProvider,
  mockMadfoatcomProvider,
  mockMepsProvider,
];

export function getPaymentProvider(
  id: PaymentProviderId
): PaymentProvider | undefined {
  return paymentProviders.find((provider) => provider.id === id);
}

export function isPaymentProviderId(value: string): value is PaymentProviderId {
  return paymentProviders.some((provider) => provider.id === value);
}

export type { PaymentProvider, PaymentProviderId } from "./types";
