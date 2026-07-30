"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import type { Dictionary, Locale } from "@/lib/i18n";
import { BlobCard } from "@/components/BlobCard";

interface OrderRow {
  id: string;
  user_id: string | null;
  guest_email: string | null;
  items: {
    name: { en: string; ar: string } | string;
    price: number;
    quantity: number;
    productSlug: string;
  }[];
  subtotal: number;
  delivery_fee: number;
  discount_amount: number;
  coupon_code: string | null;
  total: number;
  currency: string;
  payment_method: string;
}

export function ConfirmationView({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("order");
  const [order, setOrder] = useState<OrderRow | null | undefined>(undefined);

  useEffect(() => {
    if (!orderId) return;
    fetch(`/api/orders/${orderId}/confirmation`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setOrder(data?.order ?? null));
  }, [orderId]);

  if (!orderId || order === null) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center sm:px-6">
        <p className="font-body text-base text-ink/70">{dict.confirmation.notFound}</p>
      </div>
    );
  }

  if (order === undefined) return null;

  const methodLabel =
    dict.checkout.methods[order.payment_method as keyof typeof dict.checkout.methods] ??
    order.payment_method;
  const currency = dict.featured.currency;

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
      <div className="text-5xl">🎉</div>
      <h1 className="mt-4 font-display text-3xl font-bold text-pine">
        {dict.confirmation.title}
      </h1>
      <p className="mt-2 font-body text-base text-ink/70">{dict.confirmation.subtitle}</p>

      <BlobCard className="mt-8 p-6 text-start">
        <div className="flex justify-between font-body text-sm text-ink/70">
          <span>{dict.confirmation.orderNumber}</span>
          <span className="font-mono">{order.id.slice(0, 8)}</span>
        </div>
        <div className="mt-2 flex justify-between font-body text-sm text-ink/70">
          <span>{dict.confirmation.paidWith}</span>
          <span>{methodLabel}</span>
        </div>

        <div className="mt-4 flex flex-col gap-2 border-t border-pine/10 pt-4">
          {order.items.map((item) => (
            <div key={item.productSlug} className="flex justify-between font-body text-sm">
              <span className="text-ink">
                {typeof item.name === "string" ? item.name : item.name[locale]} × {item.quantity}
              </span>
              <span className="font-medium text-ink">
                {(item.price * item.quantity).toFixed(2)} {currency}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-col gap-1.5 border-t border-pine/10 pt-4 font-body text-sm">
          <div className="flex justify-between text-ink/70">
            <span>{dict.cart.subtotal}</span>
            <span>
              {Number(order.subtotal).toFixed(2)} {currency}
            </span>
          </div>
          <div className="flex justify-between text-ink/70">
            <span>{Number(order.delivery_fee) > 0 ? dict.cart.delivery : dict.cart.freeDelivery}</span>
            <span>
              {Number(order.delivery_fee) > 0
                ? `${Number(order.delivery_fee).toFixed(2)} ${currency}`
                : dict.cart.freeDelivery}
            </span>
          </div>
          {Number(order.discount_amount) > 0 && (
            <div className="flex justify-between text-pine">
              <span>
                {dict.cart.discount}
                {order.coupon_code ? ` (${order.coupon_code})` : ""}
              </span>
              <span>
                −{Number(order.discount_amount).toFixed(2)} {currency}
              </span>
            </div>
          )}
        </div>

        <div className="mt-2 flex justify-between border-t border-pine/10 pt-4 font-display font-bold text-pine">
          <span>{dict.confirmation.total}</span>
          <span>
            {Number(order.total).toFixed(2)} {currency}
          </span>
        </div>
      </BlobCard>

      {order.user_id === null && order.guest_email && (
        <BlobCard className="mt-4 p-6">
          <p className="font-body text-sm text-ink/70">{dict.confirmation.createAccountPrompt}</p>
          <Link
            href={`/${locale}/signup`}
            className="mt-4 inline-block rounded-full border border-pine/30 px-6 py-2.5 font-body text-sm font-semibold text-pine transition-colors hover:bg-pine/5"
          >
            {dict.confirmation.createAccountButton}
          </Link>
        </BlobCard>
      )}

      <Link
        href={`/${locale}/shop`}
        className="mt-8 inline-block rounded-full bg-coral-deep px-6 py-3 font-body text-sm font-semibold text-white transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
      >
        {dict.confirmation.continueShopping}
      </Link>
    </div>
  );
}
