import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminCard, AdminButton } from "@/components/admin/AdminUI";
import { ReengageButton } from "./ReengageButton";
import { CsvExportButton } from "@/components/admin/CsvExportButton";

export default async function AdminReportsPage() {
  const supabase = createAdminClient();

  const [{ data: cartRows }, { data: orderRows }, { data: { users } }, { data: adminRows }] = await Promise.all([
    supabase.from("cart_items").select("user_id"),
    supabase.from("orders").select("user_id"),
    supabase.auth.admin.listUsers({ perPage: 1000 }),
    supabase.from("admin_users").select("user_id"),
  ]);

  const adminIds = new Set((adminRows ?? []).map((row) => row.user_id));
  const customers = users.filter((user) => !adminIds.has(user.id));
  const cartUserIds = new Set((cartRows ?? []).map((row) => row.user_id));

  const ordersByUser = new Map<string, number>();
  for (const row of orderRows ?? []) {
    ordersByUser.set(row.user_id, (ordersByUser.get(row.user_id) ?? 0) + 1);
  }
  const orderedUserIds = new Set(ordersByUser.keys());
  const repeatCustomers = customers.filter((user) => (ordersByUser.get(user.id) ?? 0) >= 2);
  const customersWithOrders = customers.filter((user) => ordersByUser.has(user.id));
  const repeatCustomerRate =
    customersWithOrders.length > 0 ? (repeatCustomers.length / customersWithOrders.length) * 100 : 0;

  const abandonedCartUsers = customers.filter(
    (user) => cartUserIds.has(user.id) && !orderedUserIds.has(user.id)
  );
  const noOrderUsers = customers.filter((user) => !orderedUserIds.has(user.id));

  const identifier = (user: { email?: string | null; phone?: string | null; id: string }) =>
    user.email || user.phone || user.id;

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="font-body text-2xl font-bold text-cloud">Reports</h1>
        <Link href="/admin/reports/orders">
          <AdminButton type="button" variant="secondary">
            Orders report
          </AdminButton>
        </Link>
      </div>

      <AdminCard className="mt-6">
        <p className="font-body text-xs uppercase tracking-wide text-cloud/50">Repeat-customer rate</p>
        <p className="mt-2 font-body text-xl font-bold text-cloud">{repeatCustomerRate.toFixed(1)}%</p>
        <p className="mt-1 font-body text-sm text-cloud/60">
          {repeatCustomers.length} of {customersWithOrders.length} customers with at least one order have placed 2 or more.
        </p>
      </AdminCard>

      <AdminCard className="mt-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-body text-lg font-semibold text-cloud">Abandoned carts</h2>
            <p className="mt-1 font-body text-sm text-cloud/60">
              Signed-in users with items in their cart who never completed checkout.
            </p>
          </div>
          <CsvExportButton
            rows={abandonedCartUsers.map((user) => ({ Customer: identifier(user) }))}
            filename="abandoned-carts.csv"
          />
        </div>
        <table className="mt-4 w-full border-collapse font-body text-sm text-cloud">
          <thead>
            <tr className="border-b border-cloud/10 text-cloud/60">
              <th className="py-2 text-start">Customer</th>
            </tr>
          </thead>
          <tbody>
            {abandonedCartUsers.map((user) => (
              <tr key={user.id} className="border-b border-cloud/5">
                <td className="py-2">{identifier(user)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4">
          <ReengageButton
            userIds={abandonedCartUsers.map((u) => u.id)}
            reason="abandoned_cart"
            label={`Send mock re-engagement email to all (${abandonedCartUsers.length})`}
          />
        </div>
      </AdminCard>

      <AdminCard className="mt-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-body text-lg font-semibold text-cloud">No orders yet</h2>
            <p className="mt-1 font-body text-sm text-cloud/60">
              Signed-up users who have never placed an order.
            </p>
          </div>
          <CsvExportButton
            rows={noOrderUsers.map((user) => ({ Customer: identifier(user) }))}
            filename="no-orders.csv"
          />
        </div>
        <table className="mt-4 w-full border-collapse font-body text-sm text-cloud">
          <thead>
            <tr className="border-b border-cloud/10 text-cloud/60">
              <th className="py-2 text-start">Customer</th>
            </tr>
          </thead>
          <tbody>
            {noOrderUsers.map((user) => (
              <tr key={user.id} className="border-b border-cloud/5">
                <td className="py-2">{identifier(user)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4">
          <ReengageButton
            userIds={noOrderUsers.map((u) => u.id)}
            reason="no_order"
            label={`Send mock re-engagement email to all (${noOrderUsers.length})`}
          />
        </div>
      </AdminCard>
    </div>
  );
}
