import type { Metadata } from "next";
import { getDictionary, isLocale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSiteSettings } from "@/lib/site-settings";
import { itemName, isOrderStatus, type OrderRow } from "@/lib/orders";
import { BlobCard } from "@/components/BlobCard";
import { CancelOrderButton } from "@/components/account/CancelOrderButton";
import { AuthCard } from "@/components/auth/AuthCard";
import Link from "next/link";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return { title: dict.orders.title, robots: { index: false, follow: false } };
}

export default async function OrdersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <AuthCard title={dict.orders.title}>
        <p className="font-body text-sm text-ink/70">{dict.orders.loginRequired}</p>
        <Link
          href={`/${locale}/login`}
          className="self-start font-body text-sm font-semibold text-pine hover:text-coral-deep"
        >
          {dict.auth.logIn}
        </Link>
      </AuthCard>
    );
  }

  const [{ data }, settings] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, user_id, guest_email, items, subtotal, delivery_fee, discount_amount, coupon_code, total, currency, payment_method, payment_ref, status, admin_note, delivery_name, delivery_phone, delivery_address, delivery_city, cancelled_at, cancellation_reason, cancelled_by, created_at"
      )
      .order("created_at", { ascending: false }),
    getSiteSettings(supabase),
  ]);

  const orders = (data ?? []) as OrderRow[];

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-pine">{dict.orders.title}</h1>

      {orders.length === 0 ? (
        <p className="mt-4 font-body text-base text-ink/70">{dict.orders.empty}</p>
      ) : (
        <div className="mt-8 flex flex-col gap-4">
          {orders.map((order) => {
            // Server Component rendered once per request (no client
            // re-render to be impure against) — Date.now() here is just
            // "now, as of this page load", the same thing the /api/orders/
            // [id]/cancel route itself re-checks server-side before acting.
            const isCancellable =
              (order.status === "pending" || order.status === "processing") &&
              // eslint-disable-next-line react-hooks/purity
              Date.now() - new Date(order.created_at).getTime() <
                settings.orderCancellationWindowMinutes * 60_000;
            const statusLabel = isOrderStatus(order.status)
              ? dict.orders.status[order.status]
              : order.status;

            return (
              <BlobCard key={order.id} className="p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-body text-sm font-semibold text-ink">
                      {dict.confirmation.orderNumber} {order.id.slice(0, 8)}
                    </p>
                    <p className="font-body text-xs text-ink/60">
                      {dict.orders.placedOn} {new Date(order.created_at).toLocaleDateString(locale)}
                    </p>
                  </div>
                  <span className="rounded-full bg-mist px-3 py-1 font-body text-xs font-semibold text-pine">
                    {statusLabel}
                  </span>
                </div>

                <div className="mt-3 flex flex-col gap-1">
                  {order.items.map((item, index) => (
                    <div key={index} className="flex justify-between font-body text-sm text-ink/80">
                      <span>
                        {itemName(item)} × {item.quantity}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex items-end justify-between border-t border-pine/10 pt-3">
                  <span className="font-display font-bold text-pine">
                    {Number(order.total).toFixed(2)} {dict.featured.currency}
                  </span>
                  {isCancellable && (
                    <CancelOrderButton
                      orderId={order.id}
                      createdAt={order.created_at}
                      windowMinutes={settings.orderCancellationWindowMinutes}
                      dict={dict}
                    />
                  )}
                </div>
              </BlobCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
