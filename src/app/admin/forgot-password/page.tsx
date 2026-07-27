"use client";

import { useState } from "react";
import Link from "next/link";
import { createAdminAuthClient } from "@/lib/supabase/admin-client";
import { AdminCard, AdminField, AdminButton, AdminError, AdminNotice } from "@/components/admin/AdminUI";

export default function AdminForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const supabase = createAdminAuthClient();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${siteUrl}/admin/auth/callback?next=/admin/reset-password`,
    });

    setSubmitting(false);
    if (resetError) {
      setError("Couldn't send the reset email. Please try again.");
      return;
    }
    setSent(true);
  };

  if (sent) {
    return (
      <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-6 py-16">
        <AdminCard>
          <h1 className="font-body text-2xl font-bold text-cloud">Reset your password</h1>
          <div className="mt-4">
            <AdminNotice message="Check your email for a password reset link." />
          </div>
          <Link
            href="/admin/login"
            className="mt-4 inline-block font-body text-sm font-medium text-cloud/70 hover:text-marigold"
          >
            Back to log in
          </Link>
        </AdminCard>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-6 py-16">
      <AdminCard>
        <h1 className="font-body text-2xl font-bold text-cloud">Reset your password</h1>
        <p className="mt-2 font-body text-sm text-cloud/70">
          Enter your admin email and we&apos;ll send you a reset link.
        </p>
        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <AdminField
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <AdminError message={error} />
          <AdminButton type="submit" disabled={submitting}>
            {submitting ? "Sending…" : "Send reset link"}
          </AdminButton>
        </form>
        <Link
          href="/admin/login"
          className="mt-4 inline-block font-body text-sm font-medium text-cloud/70 hover:text-marigold"
        >
          Back to log in
        </Link>
      </AdminCard>
    </div>
  );
}
