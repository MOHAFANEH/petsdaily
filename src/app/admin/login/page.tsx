"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createAdminAuthClient } from "@/lib/supabase/admin-client";
import { AdminCard, AdminField, AdminButton, AdminError } from "@/components/admin/AdminUI";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const supabase = createAdminAuthClient();
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (signInError || !signInData.user) {
      setSubmitting(false);
      setError("Couldn't log you in. Check your details and try again.");
      return;
    }

    // Being a valid Supabase Auth user isn't enough — must be allow-listed.
    const { data: adminRow } = await supabase
      .from("admin_users")
      .select("user_id")
      .eq("user_id", signInData.user.id)
      .maybeSingle();

    if (!adminRow) {
      await supabase.auth.signOut();
      setSubmitting(false);
      setError("This account is not an admin.");
      return;
    }

    router.push("/admin");
    router.refresh();
  };

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-6 py-16">
      <AdminCard>
        <h1 className="font-body text-2xl font-bold text-cloud">PetsDaily Admin</h1>
        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <AdminField
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <AdminField
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <AdminError message={error} />
          <AdminButton type="submit" disabled={submitting}>
            {submitting ? "Logging in…" : "Log in"}
          </AdminButton>
        </form>
        <Link
          href="/admin/forgot-password"
          className="mt-4 inline-block font-body text-sm font-medium text-cloud/70 hover:text-marigold"
        >
          Forgot password?
        </Link>
      </AdminCard>
    </div>
  );
}
