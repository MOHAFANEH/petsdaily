import type { SiteSettings } from "@/lib/site-settings";

export interface DeliveryCalculation {
  fee: number;
  isFree: boolean;
  // Only set in free_above_threshold mode while under the threshold —
  // how much more the customer needs to add to unlock free delivery.
  amountToFreeDelivery: number | null;
}

// Single source of truth for the fee math, called from both the cart/
// checkout UI (for display) and the checkout API route (for the amount
// actually charged) — so the two can never drift.
export function calculateDelivery(
  subtotal: number,
  settings: Pick<SiteSettings, "deliveryMode" | "deliveryThreshold" | "deliveryFlatFee">
): DeliveryCalculation {
  if (settings.deliveryMode === "always_free") {
    return { fee: 0, isFree: true, amountToFreeDelivery: null };
  }

  if (settings.deliveryMode === "flat_fee") {
    return { fee: settings.deliveryFlatFee, isFree: false, amountToFreeDelivery: null };
  }

  // free_above_threshold
  if (subtotal >= settings.deliveryThreshold) {
    return { fee: 0, isFree: true, amountToFreeDelivery: null };
  }
  return {
    fee: settings.deliveryFlatFee,
    isFree: false,
    amountToFreeDelivery: Math.round((settings.deliveryThreshold - subtotal) * 100) / 100,
  };
}
