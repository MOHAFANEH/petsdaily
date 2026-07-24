"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { Dictionary, Locale } from "@/lib/i18n";
import {
  AuthCard,
  AuthField,
  AuthSubmitButton,
  AuthError,
  AuthNotice,
} from "@/components/auth/AuthCard";

export function ForgotPasswordForm({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const t = dict.auth.forgotPassword;

  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const supabase = createClient();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${siteUrl}/auth/callback?next=/${locale}/reset-password`,
    });

    setSubmitting(false);
    if (resetError) {
      setError(dict.auth.login.error);
      return;
    }
    setSent(true);
  };

  if (sent) {
    return (
      <AuthCard title={t.title}>
        <AuthNotice message={t.sent} />
        <Link
          href={`/${locale}/login`}
          className="self-start font-body text-sm font-semibold text-pine hover:text-coral-deep"
        >
          {t.backToLogin}
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t.title}>
      <p className="font-body text-sm text-ink/70">{t.subtitle}</p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AuthField
          label={t.email}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <AuthError message={error} />
        <AuthSubmitButton disabled={submitting}>{t.submit}</AuthSubmitButton>
      </form>
      <Link
        href={`/${locale}/login`}
        className="self-start font-body text-sm font-semibold text-pine hover:text-coral-deep"
      >
        {t.backToLogin}
      </Link>
    </AuthCard>
  );
}
