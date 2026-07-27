import { createClient } from "@/lib/supabase/server";
import { getSiteSettings } from "@/lib/site-settings";
import { AdminCard } from "@/components/admin/AdminUI";
import { SettingsForm } from "./SettingsForm";

export default async function AdminSettingsPage() {
  const supabase = await createClient();
  const settings = await getSiteSettings(supabase);

  return (
    <div>
      <h1 className="font-body text-2xl font-bold text-cloud">Social links</h1>
      <AdminCard className="mt-6">
        <SettingsForm settings={settings} />
      </AdminCard>
    </div>
  );
}
