import { createAdminClient } from "@/lib/supabase/admin";
import { AdminCard } from "@/components/admin/AdminUI";

const TYPE_LABELS: Record<string, string> = {
  new_order: "New order",
  reengagement_email: "Re-engagement email",
};

export default async function AdminNotificationsPage() {
  const supabase = createAdminClient();
  const { data: notifications } = await supabase
    .from("admin_notifications")
    .select("id, type, recipient_email, subject, body, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div>
      <h1 className="font-body text-2xl font-bold text-cloud">Notifications</h1>
      <p className="mt-1 font-body text-sm text-cloud/60">
        New-order alerts and re-engagement emails are mocked this phase — nothing here was actually sent.
      </p>

      <div className="mt-6 flex flex-col gap-3">
        {(notifications ?? []).length === 0 && (
          <AdminCard>
            <p className="font-body text-sm text-cloud/60">No notifications yet.</p>
          </AdminCard>
        )}
        {(notifications ?? []).map((notification) => (
          <AdminCard key={notification.id}>
            <div className="flex items-center justify-between gap-4">
              <span className="rounded-full bg-marigold/20 px-3 py-1 font-body text-xs font-semibold text-marigold">
                {TYPE_LABELS[notification.type] ?? notification.type}
              </span>
              <span className="font-body text-xs text-cloud/50">
                {new Date(notification.created_at).toLocaleString()}
              </span>
            </div>
            <p className="mt-3 font-body text-sm font-semibold text-cloud">{notification.subject}</p>
            {notification.recipient_email && (
              <p className="font-body text-xs text-cloud/50">To: {notification.recipient_email}</p>
            )}
            <p className="mt-2 whitespace-pre-line font-body text-sm text-cloud/70">{notification.body}</p>
          </AdminCard>
        ))}
      </div>
    </div>
  );
}
