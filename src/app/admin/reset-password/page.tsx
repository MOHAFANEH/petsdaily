"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createAdminAuthClient } from "@/lib/supabase/admin-client";
import { AdminCard, AdminField, AdminButton, AdminError } from "@/components/admin/AdminUI";

export default function AdminResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const supabase = createAdminAuthClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });

    setSubmitting(false);
    if (updateError) {
      setError("Couldn't update your password. Please try again.");
      return;
    }

    router.push("/admin");
    router.refresh();
  };

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-6 py-16">
      <AdminCard>
        <h1 className="font-body text-2xl font-bold text-cloud">Choose a new password</h1>
        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <AdminField
            label="New password"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <AdminError message={error} />
          <AdminButton type="submit" disabled={submitting}>
            {submitting ? "Updating…" : "Update password"}
          </AdminButton>
        </form>
      </AdminCard>
    </div>
  );
}
