import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminCard } from "@/components/admin/AdminUI";
import { OrderControls } from "./OrderControls";
import {
  ORDER_STATUS_CLASSES,
  ORDER_STATUS_LABELS,
  isOrderStatus,
  isGuestOrder,
  itemName,
  type OrderRow,
  type OrderStatusHistoryRow,
} from "@/lib/orders";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = createAdminClient();

  const [{ data: orderData }, { data: historyData }] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, user_id, guest_email, items, subtotal, delivery_fee, discount_amount, coupon_code, total, currency, payment_method, payment_ref, status, admin_note, delivery_name, delivery_phone, delivery_address, delivery_city, cancelled_at, cancellation_reason, cancelled_by, created_at"
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("order_status_history")
      .select("id, order_id, from_status, to_status, changed_by_email, created_at")
      .eq("order_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (!orderData) notFound();
  const order = orderData as OrderRow;
  const history = (historyData ?? []) as OrderStatusHistoryRow[];
  const isGuest = isGuestOrder(order);

  // The customer's account email isn't on the order row (delivery details are
  // captured separately at checkout), so look it up for the customer panel —
  // guest orders have no account to look up at all.
  let accountIdentifier = order.guest_email ?? "—";
  if (!isGuest && order.user_id) {
    const { data: userResult } = await supabase.auth.admin.getUserById(order.user_id);
    accountIdentifier = userResult?.user?.email || userResult?.user?.phone || order.user_id;
  }

  const items = order.items ?? [];
  const statusLabel = isOrderStatus(order.status)
    ? ORDER_STATUS_LABELS[order.status]
    : order.status;
  const statusClass = isOrderStatus(order.status)
    ? ORDER_STATUS_CLASSES[order.status]
    : "bg-cloud/10 text-cloud/60";

  return (
    <div>
      <Link href="/admin/orders" className="font-body text-sm font-semibold text-cloud/70 hover:text-marigold">
        ← Back to orders
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="font-body text-2xl font-bold text-cloud">Order {order.id.slice(0, 8)}</h1>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusClass}`}>
          {statusLabel}
        </span>
        {isGuest && (
          <span className="rounded-full bg-cloud/15 px-2.5 py-0.5 text-xs font-semibold text-cloud/70">
            Guest checkout
          </span>
        )}
      </div>
      <p className="mt-1 font-body text-sm text-cloud/60">
        Placed {new Date(order.created_at).toLocaleString()}
      </p>

      {order.status === "cancelled" && order.cancellation_reason && (
        <AdminCard className="mt-4 border border-coral-deep/30">
          <p className="font-body text-sm font-semibold text-coral-deep">Cancelled</p>
          <p className="mt-1 font-body text-sm text-cloud">{order.cancellation_reason}</p>
          <p className="mt-1 font-body text-xs text-cloud/50">
            {order.cancelled_at && new Date(order.cancelled_at).toLocaleString()}
            {order.cancelled_by && ` · by ${order.cancelled_by}`}
          </p>
        </AdminCard>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <AdminCard>
          <h2 className="font-body text-lg font-semibold text-cloud">Customer</h2>
          <dl className="mt-3 flex flex-col gap-2 font-body text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-cloud/60">{isGuest ? "Guest email" : "Account"}</dt>
              <dd className="text-cloud">{accountIdentifier}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-cloud/60">Name on delivery</dt>
              <dd className="text-cloud">{order.delivery_name}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-cloud/60">Phone</dt>
              <dd className="text-cloud">{order.delivery_phone}</dd>
            </div>
          </dl>
        </AdminCard>

        <AdminCard>
          <h2 className="font-body text-lg font-semibold text-cloud">Delivery address</h2>
          <p className="mt-3 font-body text-sm text-cloud">{order.delivery_address}</p>
          <p className="font-body text-sm text-cloud">{order.delivery_city}</p>
        </AdminCard>
      </div>

      <AdminCard className="mt-4">
        <h2 className="font-body text-lg font-semibold text-cloud">Items</h2>
        <p className="mt-1 font-body text-xs text-cloud/50">
          Prices as captured at order time — later catalog edits don&apos;t change this record.
        </p>
        <table className="mt-4 w-full border-collapse font-body text-sm text-cloud">
          <thead>
            <tr className="border-b border-cloud/10 text-cloud/60">
              <th className="py-2 text-start">Product</th>
              <th className="py-2 text-start">Qty</th>
              <th className="py-2 text-start">Unit price</th>
              <th className="py-2 text-end">Line total</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={`${item.productSlug}-${index}`} className="border-b border-cloud/5">
                <td className="py-2">{itemName(item)}</td>
                <td className="py-2">{item.quantity}</td>
                <td className="whitespace-nowrap py-2">{Number(item.price).toFixed(2)} JOD</td>
                <td className="whitespace-nowrap py-2 text-end">
                  {(Number(item.price) * item.quantity).toFixed(2)} JOD
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 flex flex-col gap-1.5 border-t border-cloud/10 pt-4 font-body text-sm">
          <div className="flex justify-between text-cloud/70">
            <span>Subtotal</span>
            <span>{Number(order.subtotal).toFixed(2)} {order.currency}</span>
          </div>
          <div className="flex justify-between text-cloud/70">
            <span>Delivery fee</span>
            <span>{Number(order.delivery_fee).toFixed(2)} {order.currency}</span>
          </div>
          {Number(order.discount_amount) > 0 && (
            <div className="flex justify-between text-marigold">
              <span>Discount{order.coupon_code ? ` (${order.coupon_code})` : ""}</span>
              <span>−{Number(order.discount_amount).toFixed(2)} {order.currency}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-cloud/10 pt-1.5 font-bold text-cloud">
            <span>Total</span>
            <span>{Number(order.total).toFixed(2)} {order.currency}</span>
          </div>
        </div>
        <p className="mt-4 font-body text-sm text-cloud/60">
          Paid via <span className="capitalize text-cloud">{order.payment_method}</span>
          {order.payment_ref && (
            <span className="text-cloud/50"> · ref {order.payment_ref}</span>
          )}
        </p>
      </AdminCard>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <AdminCard>
          <h2 className="font-body text-lg font-semibold text-cloud">Update order</h2>
          <div className="mt-4">
            <OrderControls
              orderId={order.id}
              status={order.status}
              adminNote={order.admin_note}
            />
          </div>
        </AdminCard>

        <AdminCard>
          <h2 className="font-body text-lg font-semibold text-cloud">Status history</h2>
          {history.length === 0 ? (
            <p className="mt-3 font-body text-sm text-cloud/60">
              No status changes yet — this order is still in its original state.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-3">
              {history.map((entry) => (
                <li key={entry.id} className="border-b border-cloud/5 pb-3 last:border-0 last:pb-0">
                  <p className="font-body text-sm text-cloud">
                    {entry.from_status ?? "—"} → <strong>{entry.to_status}</strong>
                  </p>
                  <p className="font-body text-xs text-cloud/50">
                    {new Date(entry.created_at).toLocaleString()}
                    {entry.changed_by_email && ` · ${entry.changed_by_email}`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>
      </div>
    </div>
  );
}
