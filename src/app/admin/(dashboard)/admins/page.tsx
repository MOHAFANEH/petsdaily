import { createAdminClient } from "@/lib/supabase/admin";
import { AdminCard } from "@/components/admin/AdminUI";
import { AddAdminForm } from "./AddAdminForm";

export default async function AdminAdminsPage() {
  const supabase = createAdminClient();
  const { data: admins } = await supabase
    .from("admin_users")
    .select("user_id, email, created_at")
    .order("created_at", { ascending: true });

  return (
    <div>
      <h1 className="font-body text-2xl font-bold text-cloud">Admin users</h1>

      <AdminCard className="mt-6">
        <h2 className="font-body text-lg font-semibold text-cloud">Add admin</h2>
        <p className="mt-1 font-body text-sm text-cloud/60">
          They can sign in at /admin/login with this email and password.
        </p>
        <div className="mt-4">
          <AddAdminForm />
        </div>
      </AdminCard>

      <AdminCard className="mt-6">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse font-body text-sm text-cloud">
            <thead>
              <tr className="border-b border-cloud/10 text-cloud/60">
                <th className="py-2 text-start">Email</th>
                <th className="py-2 text-start">Added</th>
              </tr>
            </thead>
            <tbody>
              {(admins ?? []).map((admin) => (
                <tr key={admin.user_id} className="border-b border-cloud/5">
                  <td className="py-2">{admin.email}</td>
                  <td className="py-2">{new Date(admin.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminCard>
    </div>
  );
}
