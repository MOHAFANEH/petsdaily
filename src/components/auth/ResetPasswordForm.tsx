"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Dictionary, Locale } from "@/lib/i18n";
import { AuthCard, AuthField, AuthSubmitButton, AuthError } from "@/components/auth/AuthCard";

export function ResetPasswordForm({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const router = useRouter();
  const t = dict.auth.resetPassword;

  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });

    setSubmitting(false);
    if (updateError) {
      setError(dict.auth.login.error);
      return;
    }

    router.push(`/${locale}`);
    router.refresh();
  };

  return (
    <AuthCard title={t.title}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AuthField
          label={t.password}
          type="password"
          autoComplete="new-password"
          required
          minLength={6}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <AuthError message={error} />
        <AuthSubmitButton disabled={submitting}>{t.submit}</AuthSubmitButton>
      </form>
    </AuthCard>
  );
}
