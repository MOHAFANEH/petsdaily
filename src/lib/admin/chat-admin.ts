import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

// Human-readable "who" for chat conversations in the admin panel: the
// customer's profile name and email/phone, or "Guest". Looked up per
// distinct user id (the list is capped, so this stays a handful of calls).
export async function customerLabels(
  admin: SupabaseClient,
  userIds: string[]
): Promise<Map<string, string>> {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return new Map();

  const [{ data: profiles }, users] = await Promise.all([
    admin.from("customer_profiles").select("user_id, full_name").in("user_id", ids),
    Promise.all(ids.map((id) => admin.auth.admin.getUserById(id))),
  ]);
  const nameById = new Map((profiles ?? []).map((p) => [p.user_id as string, p.full_name as string | null]));

  const labels = new Map<string, string>();
  users.forEach(({ data }, index) => {
    const id = ids[index];
    const contact = data.user?.email || (data.user?.phone ? `+${data.user.phone}` : "");
    const name = nameById.get(id);
    labels.set(id, [name, contact].filter(Boolean).join(" · ") || "Customer (deleted)");
  });
  return labels;
}
