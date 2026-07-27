"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useCart, useCartLinesWithProducts } from "@/lib/cart";
import { paymentProviders } from "@/lib/payments";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { Product } from "@/lib/products";
import { BlobCard } from "@/components/BlobCard";
import { AuthField, AuthSubmitButton, AuthError } from "@/components/auth/AuthCard";

export function CheckoutForm({
  locale,
  dict,
  products,
}: {
  locale: Locale;
  dict: Dictionary;
  products: Product[];
}) {
  const router = useRouter();
  const t = dict.checkout;

  const [sessionState, setSessionState] = useState<"loading" | "guest" | "authed">(
    "loading"
  );
  const { clear } = useCart();
  const lines = useCartLinesWithProducts(locale, products);
  const subtotal = lines.reduce((total, line) => total + line.lineTotal, 0);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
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
        delivery: { fullName, phone, address, city },
      }),
    });

    const data = await response.json();
    setSubmitting(false);

    if (!response.ok) {
      setError(data.error ?? t.error);
      return;
    }

    clear();
    router.push(`/${locale}/checkout/confirmation?order=${data.orderId}`);
  };

  if (sessionState === "loading") return null;

  if (sessionState === "guest") {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center sm:px-6">
        <p className="font-body text-base text-ink/70">{t.loginRequired}</p>
        <Link
          href={`/${locale}/login`}
          className="mt-6 inline-block rounded-full bg-coral-deep px-6 py-3 font-body text-sm font-semibold text-white transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
        >
          {t.logInLink}
        </Link>
      </div>
    );
  }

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

      <form onSubmit={handleSubmit} className="mt-8 grid gap-8 md:grid-cols-2">
        <div className="flex flex-col gap-6">
          <BlobCard className="flex flex-col gap-4 p-6">
            <h2 className="font-display text-lg font-bold text-pine">
              {t.deliveryDetails}
            </h2>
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
          <div className="flex justify-between border-t border-pine/10 pt-3 font-display font-bold text-pine">
            <span>{dict.cart.subtotal}</span>
            <span>
              {subtotal.toFixed(2)} {dict.featured.currency}
            </span>
          </div>

          <AuthError message={error} />
          <AuthSubmitButton disabled={submitting}>
            {submitting ? t.placingOrder : t.placeOrder}
          </AuthSubmitButton>
        </BlobCard>
      </form>
    </div>
  );
}
