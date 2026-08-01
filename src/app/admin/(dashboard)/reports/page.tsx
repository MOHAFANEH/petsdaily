import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminCard, AdminButton } from "@/components/admin/AdminUI";
import { ReengageButton } from "./ReengageButton";
import { CsvExportButton } from "@/components/admin/CsvExportButton";

const GENDER_LABELS: Record<string, string> = { male: "Male", female: "Female" };
const AGE_RANGE_LABELS: Record<string, string> = {
  under_18: "Under 18",
  "18_24": "18–24",
  "25_34": "25–34",
  "35_44": "35–44",
  "45_54": "45–54",
  "55_plus": "55+",
};

export default async function AdminReportsPage() {
  const supabase = createAdminClient();

  const [
    { data: cartRows },
    { data: orderRows },
    { data: { users } },
    { data: adminRows },
    { data: profileRows },
    { data: activeCoupons },
  ] = await Promise.all([
    supabase.from("cart_items").select("user_id"),
    supabase.from("orders").select("user_id, guest_email, total, created_at"),
    supabase.auth.admin.listUsers({ perPage: 1000 }),
    supabase.from("admin_users").select("user_id"),
    supabase.from("customer_profiles").select("user_id, full_name, gender, age_range"),
    supabase.from("coupons").select("code").eq("is_active", true).order("code"),
  ]);
  const profilesByUserId = new Map((profileRows ?? []).map((row) => [row.user_id, row]));
  const couponCodes = (activeCoupons ?? []).map((c) => c.code);

  // Guest orders (user_id null) are deliberately excluded from every
  // registered-customer stat below — grouped separately here instead of
  // silently merged into any account's history.
  const guestOrdersByEmail = new Map<string, { count: number; total: number }>();
  for (const row of orderRows ?? []) {
    if (row.user_id !== null || !row.guest_email) continue;
    const entry = guestOrdersByEmail.get(row.guest_email) ?? { count: 0, total: 0 };
    entry.count += 1;
    entry.total += Number(row.total);
    guestOrdersByEmail.set(row.guest_email, entry);
  }
  const guestOrderSummary = Array.from(guestOrdersByEmail.entries()).map(([email, stats]) => ({
    email,
    ...stats,
  }));

  const adminIds = new Set((adminRows ?? []).map((row) => row.user_id));
  const customers = users.filter((user) => !adminIds.has(user.id));
  const cartUserIds = new Set((cartRows ?? []).map((row) => row.user_id));

  const ordersByUser = new Map<string, number>();
  for (const row of orderRows ?? []) {
    if (!row.user_id) continue;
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

  const enrich = (user: { id: string; email?: string | null; phone?: string | null }) => {
    const profile = profilesByUserId.get(user.id);
    return {
      id: user.id,
      customer: identifier(user),
      email: user.email || "—",
      phone: user.phone || "—",
      gender: profile?.gender ? GENDER_LABELS[profile.gender] ?? profile.gender : "—",
      ageRange: profile?.age_range ? AGE_RANGE_LABELS[profile.age_range] ?? profile.age_range : "—",
    };
  };
  const abandonedCartRows = abandonedCartUsers.map(enrich);
  const noOrderRows = noOrderUsers.map(enrich);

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
            <h2 className="font-body text-lg font-semibold text-cloud">Guest checkouts</h2>
            <p className="mt-1 font-body text-sm text-cloud/60">
              Orders placed without an account, grouped by email. Kept separate from registered-customer stats above — an account created later with the same email is linked automatically going forward, not retroactively merged into these numbers.
            </p>
          </div>
          <CsvExportButton
            rows={guestOrderSummary.map((g) => ({
              Email: g.email,
              Orders: g.count,
              "Total (JOD)": g.total.toFixed(2),
            }))}
            filename="guest-checkouts.csv"
          />
        </div>
        <table className="mt-4 w-full border-collapse font-body text-sm text-cloud">
          <thead>
            <tr className="border-b border-cloud/10 text-cloud/60">
              <th className="py-2 text-start">Email</th>
              <th className="py-2 text-start">Orders</th>
              <th className="py-2 text-start">Total spent</th>
            </tr>
          </thead>
          <tbody>
            {guestOrderSummary.map((g) => (
              <tr key={g.email} className="border-b border-cloud/5">
                <td className="py-2">{g.email}</td>
                <td className="py-2">{g.count}</td>
                <td className="py-2">{g.total.toFixed(2)} JOD</td>
              </tr>
            ))}
            {guestOrderSummary.length === 0 && (
              <tr>
                <td colSpan={3} className="py-2 text-cloud/60">
                  No guest checkouts yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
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
            rows={abandonedCartRows.map((row) => ({
              Customer: row.customer,
              Email: row.email,
              Phone: row.phone,
              Gender: row.gender,
              "Age range": row.ageRange,
            }))}
            filename="abandoned-carts.csv"
          />
        </div>
        <table className="mt-4 w-full border-collapse font-body text-sm text-cloud">
          <thead>
            <tr className="border-b border-cloud/10 text-cloud/60">
              <th className="py-2 text-start">Customer</th>
              <th className="py-2 text-start">Email</th>
              <th className="py-2 text-start">Phone</th>
              <th className="py-2 text-start">Gender</th>
              <th className="py-2 text-start">Age range</th>
            </tr>
          </thead>
          <tbody>
            {abandonedCartRows.map((row) => (
              <tr key={row.id} className="border-b border-cloud/5">
                <td className="py-2">{row.customer}</td>
                <td className="py-2">{row.email}</td>
                <td className="py-2">{row.phone}</td>
                <td className="py-2">{row.gender}</td>
                <td className="py-2">{row.ageRange}</td>
              </tr>
            ))}
            {abandonedCartRows.length === 0 && (
              <tr>
                <td colSpan={5} className="py-2 text-cloud/60">
                  No abandoned carts right now.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <div className="mt-4">
          <ReengageButton
            userIds={abandonedCartUsers.map((u) => u.id)}
            reason="abandoned_cart"
            label={`Send mock re-engagement email to all (${abandonedCartUsers.length})`}
            couponCodes={couponCodes}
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
            rows={noOrderRows.map((row) => ({
              Customer: row.customer,
              Email: row.email,
              Phone: row.phone,
              Gender: row.gender,
              "Age range": row.ageRange,
            }))}
            filename="no-orders.csv"
          />
        </div>
        <table className="mt-4 w-full border-collapse font-body text-sm text-cloud">
          <thead>
            <tr className="border-b border-cloud/10 text-cloud/60">
              <th className="py-2 text-start">Customer</th>
              <th className="py-2 text-start">Email</th>
              <th className="py-2 text-start">Phone</th>
              <th className="py-2 text-start">Gender</th>
              <th className="py-2 text-start">Age range</th>
            </tr>
          </thead>
          <tbody>
            {noOrderRows.map((row) => (
              <tr key={row.id} className="border-b border-cloud/5">
                <td className="py-2">{row.customer}</td>
                <td className="py-2">{row.email}</td>
                <td className="py-2">{row.phone}</td>
                <td className="py-2">{row.gender}</td>
                <td className="py-2">{row.ageRange}</td>
              </tr>
            ))}
            {noOrderRows.length === 0 && (
              <tr>
                <td colSpan={5} className="py-2 text-cloud/60">
                  Every signed-up customer has placed at least one order.
                </td>
              </tr>
            )}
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
