"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useCart, useCartLinesWithProducts } from "@/lib/cart";
import { paymentProviders } from "@/lib/payments";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { Product } from "@/lib/products";
import type { SiteSettings } from "@/lib/site-settings";
import { BlobCard } from "@/components/BlobCard";
import { AuthField, AuthSubmitButton, AuthError } from "@/components/auth/AuthCard";
import { OrderSummaryExtras, type OrderSummaryTotals } from "@/components/checkout/OrderSummaryExtras";

// A logged-in customer's details, loaded server-side by the checkout page.
export interface CheckoutPrefill {
  fullName: string;
  phone: string;
  address: string;
  city: string;
  hasSavedAddress: boolean;
}

export function CheckoutForm({
  locale,
  dict,
  products,
  settings,
  prefill,
}: {
  locale: Locale;
  dict: Dictionary;
  products: Product[];
  settings: SiteSettings;
  prefill: CheckoutPrefill | null;
}) {
  const router = useRouter();
  const t = dict.checkout;

  const [sessionState, setSessionState] = useState<"loading" | "guest" | "authed">(
    "loading"
  );
  const { lines: cartLines, clear } = useCart();
  const lines = useCartLinesWithProducts(locale, products);
  const subtotal = lines.reduce((total, line) => total + line.lineTotal, 0);
  const [totals, setTotals] = useState<OrderSummaryTotals | null>(null);

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState(prefill?.fullName ?? "");
  const [phone, setPhone] = useState(prefill?.phone ?? "");
  const [address, setAddress] = useState(prefill?.address ?? "");
  const [city, setCity] = useState(prefill?.city ?? "");
  // Ticked by default only when they already saved one (keeps it current).
  const [saveAddress, setSaveAddress] = useState(prefill?.hasSavedAddress ?? false);
  const [paymentMethod, setPaymentMethod] = useState(paymentProviders[0].id);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSessionState(session ? "authed" : "guest");
    });
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const response = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        paymentMethod,
        simulateFailure,
        delivery: { fullName, phone, address, city, email: sessionState === "guest" ? email : undefined },
        // Logged-in only: remember phone/address/city for the next checkout.
        saveAddress: sessionState === "authed" && saveAddress,
        // Only meaningful for guest checkout — a logged-in user's cart is
        // read server-side from cart_items, never from what the client
        // sends. Still fully re-priced/re-validated server-side either way.
        guestLines: sessionState === "guest" ? cartLines : undefined,
        // The server never trusts these — it recomputes subtotal, delivery
        // fee, and discount from scratch. The coupon code is the only part
        // of this that's actually load-bearing (which code to re-validate).
        couponCode: totals?.coupon?.code ?? null,
      }),
    });

    const data = await response.json();
    setSubmitting(false);

    if (!response.ok) {
      setError(data.error ?? t.error);
      return;
    }

    clear();
    const guestParam = sessionState === "guest" ? `&guestEmail=${encodeURIComponent(email)}` : "";
    router.push(`/${locale}/checkout/confirmation?order=${data.orderId}${guestParam}`);
  };

  if (sessionState === "loading") return null;

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center sm:px-6">
        <p className="font-body text-base text-ink/70">{t.emptyCart}</p>
        <Link
          href={`/${locale}/shop`}
          className="mt-6 inline-block rounded-full bg-coral-deep px-6 py-3 font-body text-sm font-semibold text-white transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
        >
          {dict.cart.continueShopping}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-pine">{t.title}</h1>

      {sessionState === "guest" && (
        <div className="mt-4 flex flex-wrap items-center gap-2 font-body text-sm text-ink/70">
          <span>{t.guestNotice}</span>
          <Link href={`/${locale}/login`} className="font-semibold text-pine hover:text-coral-deep">
            {t.logInLink}
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-8 grid gap-8 md:grid-cols-2">
        <div className="flex flex-col gap-6">
          <BlobCard className="flex flex-col gap-4 p-6">
            <h2 className="font-display text-lg font-bold text-pine">
              {t.deliveryDetails}
            </h2>
            {sessionState === "guest" && (
              <AuthField
                label={t.email}
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            )}
            <AuthField
              label={t.fullName}
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <AuthField
              label={t.phone}
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <AuthField
              label={t.address}
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
            <AuthField
              label={t.city}
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
            {sessionState === "authed" && (
              <label className="flex items-center gap-2 font-body text-sm text-ink/80">
                <input
                  type="checkbox"
                  checked={saveAddress}
                  onChange={(e) => setSaveAddress(e.target.checked)}
                />
                {t.saveAddress}
              </label>
            )}
          </BlobCard>

          <BlobCard className="flex flex-col gap-3 p-6">
            <h2 className="font-display text-lg font-bold text-pine">
              {t.paymentMethod}
            </h2>
            {paymentProviders.map((provider) => (
              <label
                key={provider.id}
                className="flex items-center gap-3 rounded-xl border border-pine/20 px-4 py-3 has-[:checked]:border-pine has-[:checked]:bg-pine/5"
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value={provider.id}
                  checked={paymentMethod === provider.id}
                  onChange={() => setPaymentMethod(provider.id)}
                />
                <span className="font-body text-sm font-medium text-ink">
                  {t.methods[provider.labelKey]}
                </span>
                {provider.isMock && (
                  <span className="ms-auto rounded-full bg-marigold/30 px-2 py-0.5 text-xs font-semibold text-pine">
                    {t.demoBadge}
                  </span>
                )}
              </label>
            ))}

            <label className="mt-2 flex items-center gap-2 font-body text-sm text-ink/70">
              <input
                type="checkbox"
                checked={simulateFailure}
                onChange={(e) => setSimulateFailure(e.target.checked)}
              />
              {t.simulateFailure}
            </label>
          </BlobCard>
        </div>

        <BlobCard className="flex h-fit flex-col gap-4 p-6">
          <h2 className="font-display text-lg font-bold text-pine">{t.orderSummary}</h2>
          {lines.map((line) => (
            <div key={line.productSlug} className="flex justify-between font-body text-sm">
              <span className="text-ink">
                {line.name} × {line.quantity}
              </span>
              <span className="font-medium text-ink">
                {line.lineTotal.toFixed(2)} {dict.featured.currency}
              </span>
            </div>
          ))}
          <div className="flex justify-between border-t border-pine/10 pt-3 font-body text-sm">
            <span className="text-ink/70">{dict.cart.subtotal}</span>
            <span className="font-medium text-ink">
              {subtotal.toFixed(2)} {dict.featured.currency}
            </span>
          </div>
          <OrderSummaryExtras
            subtotal={subtotal}
            dict={dict}
            settings={settings}
            onTotalsChange={setTotals}
          />

          <AuthError message={error} />
          <AuthSubmitButton disabled={submitting}>
            {submitting ? t.placingOrder : t.placeOrder}
          </AuthSubmitButton>
        </BlobCard>
      </form>
    </div>
  );
}
