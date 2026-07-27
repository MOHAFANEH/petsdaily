import "server-only";
import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

// Every /api/admin/* route calls this first: verifies the caller has a
// valid admin-panel session AND is allow-listed in admin_users, then hands
// back the service-role client for the actual privileged read/write. The
// service-role client itself is never exposed to a route that skipped this
// check.
export async function requireAdmin() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return { error: NextResponse.json({ error: "Not authorized." }, { status: 401 }) };
  }
  return { admin, supabase: createAdminClient() };
}
