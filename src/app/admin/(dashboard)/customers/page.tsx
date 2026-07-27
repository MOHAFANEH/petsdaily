import { createAdminClient } from "@/lib/supabase/admin";
import { AdminCard } from "@/components/admin/AdminUI";
import { computeCustomerStats, signupSource } from "@/lib/admin/customer-stats";
import { CsvExportButton } from "@/components/admin/CsvExportButton";

export default async function AdminCustomersPage() {
  const supabase = createAdminClient();
  const [{ data: { users } }, { data: adminRows }, { data: orderRows }] = await Promise.all([
    supabase.auth.admin.listUsers({ perPage: 1000 }),
    supabase.from("admin_users").select("user_id"),
    supabase.from("orders").select("user_id, subtotal, created_at, delivery_city, delivery_address"),
  ]);
  const adminIds = new Set((adminRows ?? []).map((row) => row.user_id));
  const orders = orderRows ?? [];

  const customers = users
    .filter((user) => !adminIds.has(user.id))
    .map((user) => {
      const stats = computeCustomerStats(user.id, orders);
      return {
        id: user.id,
        identifier: user.email || user.phone || user.user_metadata?.full_name || user.id,
        createdAt: user.created_at,
        source: signupSource(user),
        ...stats,
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const csvRows = customers.map((customer) => ({
    Customer: customer.identifier,
    "Signed up": new Date(customer.createdAt).toLocaleDateString(),
    Source: customer.source,
    Location: customer.location ?? "",
    "Total spent (JOD)": customer.totalSpent.toFixed(2),
    Orders: customer.orderCount,
    "Last order": customer.lastOrderDate ? new Date(customer.lastOrderDate).toLocaleDateString() : "",
  }));

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-body text-2xl font-bold text-cloud">Customers</h1>
          <p className="mt-1 font-body text-sm text-cloud/60">{customers.length} registered users.</p>
        </div>
        <CsvExportButton rows={csvRows} filename="customers.csv" />
      </div>

      <AdminCard className="mt-6">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse font-body text-sm text-cloud">
            <thead>
              <tr className="border-b border-cloud/10 text-cloud/60">
                <th className="py-2 text-start">Customer</th>
                <th className="py-2 text-start">Signed up</th>
                <th className="py-2 text-start">Source</th>
                <th className="py-2 text-start">Location</th>
                <th className="py-2 text-start">Total spent</th>
                <th className="py-2 text-start">Orders</th>
                <th className="py-2 text-start">Last order</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((customer) => (
                <tr key={customer.id} className="border-b border-cloud/5">
                  <td className="py-2">{customer.identifier}</td>
                  <td className="py-2">{new Date(customer.createdAt).toLocaleDateString()}</td>
                  <td className="py-2">{customer.source}</td>
                  <td className="py-2">{customer.location ?? "—"}</td>
                  <td className="py-2">{customer.totalSpent.toFixed(2)} JOD</td>
                  <td className="py-2">{customer.orderCount}</td>
                  <td className="py-2">
                    {customer.lastOrderDate ? new Date(customer.lastOrderDate).toLocaleDateString() : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminCard>
    </div>
  );
}
