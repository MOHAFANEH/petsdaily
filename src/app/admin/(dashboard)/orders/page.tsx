import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminCard } from "@/components/admin/AdminUI";
import { CsvExportButton } from "@/components/admin/CsvExportButton";
import {
  ORDER_STATUSES,
  ORDER_STATUS_CLASSES,
  ORDER_STATUS_LABELS,
  isOrderStatus,
  isGuestOrder,
  type OrderRow,
} from "@/lib/orders";

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const supabase = createAdminClient();

  let query = supabase
    .from("orders")
    .select(
      "id, user_id, guest_email, items, subtotal, delivery_fee, discount_amount, coupon_code, total, currency, payment_method, payment_ref, status, admin_note, delivery_name, delivery_phone, delivery_address, delivery_city, cancelled_at, cancellation_reason, cancelled_by, created_at"
    )
    .order("created_at", { ascending: false });

  if (params.status && isOrderStatus(params.status)) query = query.eq("status", params.status);
  if (params.from) query = query.gte("created_at", params.from);
  if (params.to) query = query.lte("created_at", `${params.to}T23:59:59`);

  const { data } = await query;
  const orders = (data ?? []) as OrderRow[];

  const csvRows = orders.map((order) => ({
    "Order ID": order.id,
    Date: new Date(order.created_at).toLocaleString(),
    Customer: order.delivery_name,
    Type: isGuestOrder(order) ? "Guest" : "Registered",
    "Total (JOD)": Number(order.total).toFixed(2),
    "Payment method": order.payment_method,
    Status: order.status,
    City: order.delivery_city,
  }));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-body text-2xl font-bold text-cloud">Orders</h1>
          <p className="mt-1 font-body text-sm text-cloud/60">{orders.length} orders.</p>
        </div>
        <CsvExportButton rows={csvRows} filename="orders.csv" />
      </div>

      <AdminCard className="mt-6">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-sm font-medium text-cloud/80">Status</span>
            <select
              name="status"
              defaultValue={params.status ?? ""}
              className="rounded-lg border border-cloud/20 bg-ink px-3 py-2 font-body text-sm text-cloud"
            >
              <option value="">All statuses</option>
              {ORDER_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {ORDER_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-sm font-medium text-cloud/80">From</span>
            <input
              type="date"
              name="from"
              defaultValue={params.from}
              className="rounded-lg border border-cloud/20 bg-ink px-3 py-2 font-body text-sm text-cloud"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-sm font-medium text-cloud/80">To</span>
            <input
              type="date"
              name="to"
              defaultValue={params.to}
              className="rounded-lg border border-cloud/20 bg-ink px-3 py-2 font-body text-sm text-cloud"
            />
          </label>
          <button
            type="submit"
            className="rounded-full bg-marigold px-5 py-2.5 font-body text-sm font-semibold text-ink"
          >
            Filter
          </button>
          <Link
            href="/admin/orders"
            className="rounded-full border border-cloud/20 px-5 py-2.5 font-body text-sm font-semibold text-cloud hover:bg-cloud/10"
          >
            Reset
          </Link>
        </form>
      </AdminCard>

      <AdminCard className="mt-6">
        <table className="w-full border-collapse font-body text-sm text-cloud">
          <thead>
            <tr className="border-b border-cloud/10 text-cloud/60">
              <th className="py-2 text-start">Order</th>
              <th className="py-2 text-start">Date</th>
              <th className="py-2 text-start">Customer</th>
              <th className="py-2 text-start">Total</th>
              <th className="py-2 text-start">Payment</th>
              <th className="py-2 text-start">Status</th>
              <th className="py-2 text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id} className="border-b border-cloud/5">
                <td className="py-2 font-mono text-xs text-cloud/70">{order.id.slice(0, 8)}</td>
                <td className="whitespace-nowrap py-2">
                  {new Date(order.created_at).toLocaleString()}
                </td>
                <td className="py-2">
                  {order.delivery_name}
                  {isGuestOrder(order) && (
                    <span className="ms-2 rounded-full bg-cloud/15 px-2 py-0.5 text-xs font-semibold text-cloud/70">
                      Guest
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap py-2">{Number(order.total).toFixed(2)} JOD</td>
                <td className="py-2 capitalize">{order.payment_method}</td>
                <td className="py-2">
                  <span
                    className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      isOrderStatus(order.status)
                        ? ORDER_STATUS_CLASSES[order.status]
                        : "bg-cloud/10 text-cloud/60"
                    }`}
                  >
                    {isOrderStatus(order.status)
                      ? ORDER_STATUS_LABELS[order.status]
                      : order.status}
                  </span>
                </td>
                <td className="py-2 text-end">
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="whitespace-nowrap rounded-full border border-cloud/20 px-3 py-1.5 text-xs font-semibold text-cloud hover:bg-cloud/10"
                  >
                    View
                  </Link>
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td colSpan={7} className="py-3 text-cloud/60">
                  No orders match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </AdminCard>
    </div>
  );
}
