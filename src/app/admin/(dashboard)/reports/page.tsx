import { createAdminClient } from "@/lib/supabase/admin";
import { AdminCard } from "@/components/admin/AdminUI";
import { ReengageButton } from "./ReengageButton";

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
  const orderedUserIds = new Set((orderRows ?? []).map((row) => row.user_id));

  const abandonedCartUsers = customers.filter(
    (user) => cartUserIds.has(user.id) && !orderedUserIds.has(user.id)
  );
  const noOrderUsers = customers.filter((user) => !orderedUserIds.has(user.id));

  return (
    <div>
      <h1 className="font-body text-2xl font-bold text-cloud">Reports</h1>

      <AdminCard className="mt-6">
        <h2 className="font-body text-lg font-semibold text-cloud">Abandoned carts</h2>
        <p className="mt-1 font-body text-sm text-cloud/60">
          Signed-in users with items in their cart who never completed checkout.
        </p>
        <table className="mt-4 w-full border-collapse font-body text-sm text-cloud">
          <thead>
            <tr className="border-b border-cloud/10 text-cloud/60">
              <th className="py-2 text-start">Customer</th>
            </tr>
          </thead>
          <tbody>
            {abandonedCartUsers.map((user) => (
              <tr key={user.id} className="border-b border-cloud/5">
                <td className="py-2">{user.email || user.phone || user.id}</td>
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
        <h2 className="font-body text-lg font-semibold text-cloud">No orders yet</h2>
        <p className="mt-1 font-body text-sm text-cloud/60">
          Signed-up users who have never placed an order.
        </p>
        <table className="mt-4 w-full border-collapse font-body text-sm text-cloud">
          <thead>
            <tr className="border-b border-cloud/10 text-cloud/60">
              <th className="py-2 text-start">Customer</th>
            </tr>
          </thead>
          <tbody>
            {noOrderUsers.map((user) => (
              <tr key={user.id} className="border-b border-cloud/5">
                <td className="py-2">{user.email || user.phone || user.id}</td>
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
