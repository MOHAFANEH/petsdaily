"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { Dictionary, Locale } from "@/lib/i18n";
import { BlobCard } from "@/components/BlobCard";

interface OrderRow {
  id: string;
  items: {
    name: { en: string; ar: string };
    price: number;
    quantity: number;
    productSlug: string;
  }[];
  subtotal: number;
  currency: string;
  payment_method: string;
}

export function ConfirmationView({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("order");
  const [order, setOrder] = useState<OrderRow | null | undefined>(undefined);

  useEffect(() => {
    if (!orderId) return;
    const supabase = createClient();
    supabase
      .from("orders")
      .select("id, items, subtotal, currency, payment_method")
      .eq("id", orderId)
      .single()
      .then(({ data }) => setOrder(data ?? null));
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
                {item.name[locale]} × {item.quantity}
              </span>
              <span className="font-medium text-ink">
                {(item.price * item.quantity).toFixed(2)} {dict.featured.currency}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-4 flex justify-between border-t border-pine/10 pt-4 font-display font-bold text-pine">
          <span>{dict.confirmation.total}</span>
          <span>
            {order.subtotal.toFixed(2)} {dict.featured.currency}
          </span>
        </div>
      </BlobCard>

      <Link
        href={`/${locale}/shop`}
        className="mt-8 inline-block rounded-full bg-coral-deep px-6 py-3 font-body text-sm font-semibold text-white transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
      >
        {dict.confirmation.continueShopping}
      </Link>
    </div>
  );
}
