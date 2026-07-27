import { createAdminClient } from "@/lib/supabase/admin";
import { AdminCard } from "@/components/admin/AdminUI";

export default async function AdminCustomersPage() {
  const supabase = createAdminClient();
  const [{ data: { users } }, { data: adminRows }] = await Promise.all([
    supabase.auth.admin.listUsers({ perPage: 1000 }),
    supabase.from("admin_users").select("user_id"),
  ]);
  const adminIds = new Set((adminRows ?? []).map((row) => row.user_id));

  const customers = users
    .filter((user) => !adminIds.has(user.id))
    .map((user) => ({
      id: user.id,
      identifier: user.email || user.phone || user.user_metadata?.full_name || user.id,
      createdAt: user.created_at,
    }))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div>
      <h1 className="font-body text-2xl font-bold text-cloud">Customers</h1>
      <p className="mt-1 font-body text-sm text-cloud/60">{customers.length} registered users.</p>

      <AdminCard className="mt-6">
        <table className="w-full border-collapse font-body text-sm text-cloud">
          <thead>
            <tr className="border-b border-cloud/10 text-cloud/60">
              <th className="py-2 text-start">Customer</th>
              <th className="py-2 text-start">Signed up</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((customer) => (
              <tr key={customer.id} className="border-b border-cloud/5">
                <td className="py-2">{customer.identifier}</td>
                <td className="py-2">{new Date(customer.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </AdminCard>
    </div>
  );
}
