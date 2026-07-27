import { createAdminClient } from "@/lib/supabase/admin";
import { AdminCard } from "@/components/admin/AdminUI";
import { CsvExportButton } from "@/components/admin/CsvExportButton";

interface OrderRow {
  id: string;
  user_id: string;
  subtotal: number;
  payment_method: string;
  status: string;
  delivery_name: string;
  created_at: string;
}

export default async function AdminOrdersReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const supabase = createAdminClient();

  let query = supabase
    .from("orders")
    .select("id, user_id, subtotal, payment_method, status, delivery_name, created_at")
    .order("created_at", { ascending: false });

  if (params.from) query = query.gte("created_at", params.from);
  if (params.to) query = query.lte("created_at", `${params.to}T23:59:59`);

  const { data: orderRows } = await query;
  const orders = (orderRows ?? []) as OrderRow[];

  const csvRows = orders.map((order) => ({
    Date: new Date(order.created_at).toLocaleString(),
    Customer: order.delivery_name,
    "Total (JOD)": Number(order.subtotal).toFixed(2),
    "Payment method": order.payment_method,
    Status: order.status,
  }));

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-body text-2xl font-bold text-cloud">Orders report</h1>
          <p className="mt-1 font-body text-sm text-cloud/60">{orders.length} orders.</p>
        </div>
        <CsvExportButton rows={csvRows} filename="orders.csv" />
      </div>

      <AdminCard className="mt-6">
        <form method="get" className="flex flex-wrap items-end gap-3">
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
        </form>
      </AdminCard>

      <AdminCard className="mt-6">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse font-body text-sm text-cloud">
            <thead>
              <tr className="border-b border-cloud/10 text-cloud/60">
                <th className="py-2 text-start">Date</th>
                <th className="py-2 text-start">Customer</th>
                <th className="py-2 text-start">Total</th>
                <th className="py-2 text-start">Payment method</th>
                <th className="py-2 text-start">Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-cloud/5">
                  <td className="py-2">{new Date(order.created_at).toLocaleString()}</td>
                  <td className="py-2">{order.delivery_name}</td>
                  <td className="py-2">{Number(order.subtotal).toFixed(2)} JOD</td>
                  <td className="py-2 capitalize">{order.payment_method}</td>
                  <td className="py-2 capitalize">{order.status}</td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-2 text-cloud/60">
                    No orders match this range.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </AdminCard>
    </div>
  );
}
