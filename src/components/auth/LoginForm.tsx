"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { normalizeJordanPhone } from "@/lib/phone";
import type { Dictionary, Locale } from "@/lib/i18n";
import {
  AuthCard,
  AuthField,
  AuthSubmitButton,
  AuthError,
} from "@/components/auth/AuthCard";
import { OAuthButtons } from "@/components/auth/OAuthButtons";

export function LoginForm({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const router = useRouter();
  const t = dict.auth.login;

  const [mode, setMode] = useState<"email" | "phone">("phone");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    if (mode === "phone") {
      const normalizedPhone = normalizeJordanPhone(identifier);
      if (!normalizedPhone) {
        setSubmitting(false);
        setError(t.invalidPhone);
        return;
      }
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        phone: normalizedPhone,
        password,
      });
      setSubmitting(false);
      if (signInError) {
        setError(t.error);
        return;
      }
      router.push(`/${locale}`);
      router.refresh();
      return;
    }

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: identifier, password });

    setSubmitting(false);
    if (signInError) {
      setError(t.error);
      return;
    }

    router.push(`/${locale}`);
    router.refresh();
  };

  return (
    <AuthCard title={t.title}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AuthField
          label={mode === "email" ? t.email : t.phone}
          type={mode === "email" ? "email" : "tel"}
          autoComplete={mode === "email" ? "email" : "tel"}
          required
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
        />
        <AuthField
          label={t.password}
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <AuthError message={error} />
        <AuthSubmitButton disabled={submitting}>{t.submit}</AuthSubmitButton>
      </form>

      <button
        type="button"
        onClick={() => setMode(mode === "email" ? "phone" : "email")}
        className="self-start font-body text-sm font-semibold text-pine hover:text-coral-deep"
      >
        {mode === "email" ? t.usePhone : t.useEmail}
      </button>

      <Link
        href={`/${locale}/forgot-password`}
        className="font-body text-sm font-semibold text-pine hover:text-coral-deep"
      >
        {t.forgotPassword}
      </Link>

      <div className="border-t border-pine/10 pt-4">
        <p className="mb-3 font-body text-sm text-ink/60">{t.orContinueWith}</p>
        <OAuthButtons locale={locale} googleLabel={t.google} facebookLabel={t.facebook} />
      </div>

      <p className="font-body text-sm text-ink/70">
        {t.noAccount}{" "}
        <Link href={`/${locale}/signup`} className="font-semibold text-pine hover:text-coral-deep">
          {t.signUpLink}
        </Link>
      </p>
    </AuthCard>
  );
}
