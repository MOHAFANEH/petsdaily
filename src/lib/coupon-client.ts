"use client";

import { useCallback, useEffect, useState } from "react";

const COUPON_STORAGE_KEY = "petsdaily.coupon.v1";

export interface AppliedCoupon {
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  discountAmount: number;
}

// Client-only, ephemeral — just remembers what the customer typed across
// the cart → checkout hop. The server never trusts this value; /api/checkout
// re-validates the code from scratch (see lib/coupons.ts), so a tampered or
// stale localStorage entry can only ever fail closed, never grant a
// discount it shouldn't.
export function useAppliedCoupon() {
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // One-time sync from localStorage (an external system) into React state
    // on mount — can't use a lazy useState initializer instead, since that
    // would read localStorage during the server-rendered pass too and
    // produce a hydration mismatch against the client's first real value.
    try {
      const raw = window.localStorage.getItem(COUPON_STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setCoupon(JSON.parse(raw));
    } catch {
      // ignore corrupt storage
    }
    setHydrated(true);
  }, []);

  const apply = useCallback((next: AppliedCoupon) => {
    setCoupon(next);
    window.localStorage.setItem(COUPON_STORAGE_KEY, JSON.stringify(next));
  }, []);

  const clear = useCallback(() => {
    setCoupon(null);
    window.localStorage.removeItem(COUPON_STORAGE_KEY);
  }, []);

  return { coupon, hydrated, apply, clear };
}
