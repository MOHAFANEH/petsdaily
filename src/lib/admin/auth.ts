import "server-only";
import { createAdminSessionClient } from "@/lib/supabase/admin-server";

export interface CurrentAdmin {
  userId: string;
  email: string;
}

// Being logged in via the admin panel's own session cookie is not enough —
// the user's id must also appear in admin_users (see supabase/schema.sql).
// The RLS policy there only lets a user read their OWN row, which is all
// this check needs (no service role required).
export async function getCurrentAdmin(): Promise<CurrentAdmin | null> {
  const supabase = await createAdminSessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("admin_users")
    .select("user_id, email")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!data) return null;
  return { userId: data.user_id, email: data.email };
}
