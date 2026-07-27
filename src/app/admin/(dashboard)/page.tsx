import { AdminCard } from "@/components/admin/AdminUI";

export default function AdminDashboardPage() {
  return (
    <div>
      <h1 className="font-body text-2xl font-bold text-cloud">Dashboard</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <AdminCard>
          <p className="font-body text-sm text-cloud/70">
            Manage products, categories, and prices in <strong>Products</strong>.
          </p>
        </AdminCard>
        <AdminCard>
          <p className="font-body text-sm text-cloud/70">
            See who&apos;s signed up in <strong>Customers</strong>, and who has an
            abandoned cart or no orders yet in <strong>Reports</strong>.
          </p>
        </AdminCard>
        <AdminCard>
          <p className="font-body text-sm text-cloud/70">
            New-order and re-engagement emails are mocked this phase — see{" "}
            <strong>Notifications</strong> for what would have been sent.
          </p>
        </AdminCard>
      </div>
    </div>
  );
}
