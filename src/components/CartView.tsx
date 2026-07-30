"use client";

import Link from "next/link";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { Product } from "@/lib/products";
import type { SiteSettings } from "@/lib/site-settings";
import { useCart, useCartLinesWithProducts } from "@/lib/cart";
import { QuantityStepper } from "@/components/QuantityStepper";
import { BlobCard } from "@/components/BlobCard";
import { OrderSummaryExtras } from "@/components/checkout/OrderSummaryExtras";
import { PriceTag } from "@/components/PriceTag";

export function CartView({
  locale,
  dict,
  products,
  settings,
}: {
  locale: Locale;
  dict: Dictionary;
  products: Product[];
  settings: SiteSettings;
}) {
  const { isHydrated, updateQuantity, removeItem } = useCart();
  const lines = useCartLinesWithProducts(locale, products);
  const subtotal = lines.reduce((total, line) => total + line.lineTotal, 0);

  if (!isHydrated) return null;

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-display text-3xl font-bold text-pine">
          {dict.cart.title}
        </h1>
        <p className="mt-3 font-body text-base text-ink/70">{dict.cart.empty}</p>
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
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-pine">
        {dict.cart.title}
      </h1>

      <div className="mt-8 flex flex-col gap-4">
        {lines.map((line) => (
          <BlobCard
            key={line.productSlug}
            className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center"
          >
            <div
              className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-mist text-2xl"
              aria-hidden="true"
            >
              🐾
            </div>

            <div className="flex-1">
              <p className="font-body text-sm font-medium text-ink">{line.name}</p>
              <PriceTag
                product={{ price: line.originalPrice, discountPrice: line.hasDiscount ? line.price : null }}
                currency={dict.featured.currency}
                className="mt-1 block font-display font-bold text-pine"
              />
            </div>

            <QuantityStepper
              label={dict.product.quantity}
              quantity={line.quantity}
              onChange={(quantity) => updateQuantity(line.productSlug, quantity)}
            />

            <div className="flex flex-col items-end gap-2 sm:min-w-24">
              <span className="font-display font-bold text-ink">
                {line.lineTotal.toFixed(2)} {dict.featured.currency}
              </span>
              <button
                type="button"
                onClick={() => removeItem(line.productSlug)}
                className="font-body text-xs font-semibold text-ink/60 hover:text-coral-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
              >
                {dict.cart.remove}
              </button>
            </div>
          </BlobCard>
        ))}
      </div>

      <div className="mt-8 flex items-center justify-between border-t border-pine/10 pt-6">
        <span className="font-body text-base font-semibold text-ink">
          {dict.cart.subtotal}
        </span>
        <span className="font-display text-2xl font-bold text-pine">
          {subtotal.toFixed(2)} {dict.featured.currency}
        </span>
      </div>

      <div className="mt-4">
        <OrderSummaryExtras subtotal={subtotal} dict={dict} settings={settings} />
      </div>

      <Link
        href={`/${locale}/checkout`}
        className="mt-6 block w-full rounded-full bg-coral-deep px-6 py-3 text-center font-body text-sm font-semibold text-white transition-transform hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
      >
        {dict.cart.checkout}
      </Link>
    </div>
  );
}
