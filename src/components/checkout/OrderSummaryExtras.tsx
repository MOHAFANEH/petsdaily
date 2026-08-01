"use client";

import { useEffect, useState } from "react";
import type { Dictionary } from "@/lib/i18n";
import type { SiteSettings } from "@/lib/site-settings";
import { calculateDelivery } from "@/lib/delivery";
import { useAppliedCoupon, type AppliedCoupon } from "@/lib/coupon-client";

const COUPON_ERROR_KEYS: Record<string, keyof Dictionary["cart"]> = {
  not_found: "couponInvalid",
  inactive: "couponInactive",
  expired: "couponExpired",
  limit_reached: "couponLimitReached",
  not_eligible: "couponNotEligible",
};

export interface OrderSummaryTotals {
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  total: number;
  coupon: AppliedCoupon | null;
}

// Shared by the cart page and the checkout form so the delivery-fee/coupon
// math and copy can never drift between the two — this is display only;
// /api/checkout independently recomputes everything server-side.
export function OrderSummaryExtras({
  subtotal,
  dict,
  settings,
  onTotalsChange,
}: {
  subtotal: number;
  dict: Dictionary;
  settings: SiteSettings;
  onTotalsChange?: (totals: OrderSummaryTotals) => void;
}) {
  const t = dict.cart;
  const currency = dict.featured.currency;
  const { coupon, apply, clear } = useAppliedCoupon();

  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const delivery = calculateDelivery(subtotal, settings);
  const discountAmount = coupon?.discountAmount ?? 0;
  const total = Math.max(0, subtotal - discountAmount + delivery.fee);

  useEffect(() => {
    onTotalsChange?.({ subtotal, deliveryFee: delivery.fee, discountAmount, total, coupon });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onTotalsChange is expected to be referentially stable (or the caller memoizes it); including it would re-run on every parent render
  }, [subtotal, delivery.fee, discountAmount, total, coupon]);

  // Deliberately not a <form> — this renders inside CheckoutForm's own
  // <form>, and nested <form> elements are invalid HTML (the browser either
  // hoists or merges them, so submitting this one could actually submit the
  // outer "Place order" form instead). A plain click/Enter handler avoids
  // the whole class of bug. The cart page has no wrapping form, so this
  // would have worked fine there — the break only shows up on checkout.
  const handleApply = async () => {
    if (!code.trim()) return;
    setBusy(true);
    setError(null);

    const res = await fetch("/api/coupons/apply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: code.trim(), subtotal }),
    });
    const data = await res.json();
    setBusy(false);

    if (!res.ok) {
      const key = COUPON_ERROR_KEYS[data.error] ?? "couponError";
      setError(t[key]);
      return;
    }

    apply({
      code: data.code,
      discountType: data.discountType,
      discountValue: data.discountValue,
      discountAmount: data.discountAmount,
    });
    setCode("");
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-between font-body text-sm">
        <span className="text-ink/70">{delivery.isFree ? t.freeDelivery : t.delivery}</span>
        <span className="font-medium text-ink">
          {delivery.isFree ? t.freeDelivery : `${delivery.fee.toFixed(2)} ${currency}`}
        </span>
      </div>

      {delivery.amountToFreeDelivery !== null && (
        <p className="font-body text-xs text-coral-deep">
          {t.addMoreForFreeDelivery.replace(
            "{amount}",
            `${delivery.amountToFreeDelivery.toFixed(2)} ${currency}`
          )}
        </p>
      )}

      {coupon ? (
        <div className="flex items-center justify-between font-body text-sm">
          <span className="text-pine">{t.couponApplied.replace("{code}", coupon.code)}</span>
          <button
            type="button"
            onClick={clear}
            className="font-semibold text-ink/60 hover:text-coral-deep"
          >
            {t.couponRemove}
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="coupon-code">
            {t.couponLabel}
          </label>
          <input
            id="coupon-code"
            type="text"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                handleApply();
              }
            }}
            placeholder={t.couponPlaceholder}
            className="min-w-0 flex-1 rounded-xl border border-pine/20 bg-white px-3 py-2 font-body text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
          />
          <button
            type="button"
            onClick={handleApply}
            disabled={busy}
            className="shrink-0 rounded-xl bg-pine px-4 py-2 font-body text-xs font-semibold text-cloud transition-colors hover:bg-coral-deep disabled:opacity-60"
          >
            {t.couponApply}
          </button>
        </div>
      )}
      {error && <p className="font-body text-xs text-coral-deep">{error}</p>}

      {discountAmount > 0 && (
        <div className="flex justify-between font-body text-sm text-pine">
          <span>{t.discount}</span>
          <span>
            −{discountAmount.toFixed(2)} {currency}
          </span>
        </div>
      )}

      <div className="flex justify-between border-t border-pine/10 pt-3 font-display font-bold text-pine">
        <span>{t.total}</span>
        <span>
          {total.toFixed(2)} {currency}
        </span>
      </div>
    </div>
  );
}
