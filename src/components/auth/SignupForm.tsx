"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { requestPhoneOtp } from "@/lib/otp/request-phone-otp";
import { normalizeJordanPhone } from "@/lib/phone";
import type { Dictionary, Locale } from "@/lib/i18n";
import {
  AuthCard,
  AuthField,
  AuthSubmitButton,
  AuthError,
  AuthNotice,
} from "@/components/auth/AuthCard";

export function SignupForm({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const router = useRouter();
  const t = dict.auth.signup;

  const [mode, setMode] = useState<"email" | "phone">("phone");
  const [step, setStep] = useState<"details" | "verify">("details");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const sendDetails = async () => {
    setError(null);
    setSubmitting(true);
    const supabase = createClient();

    if (mode === "email") {
      const { error: signUpError } = await supabase.auth.signUp({
        email: identifier,
        password,
      });
      setSubmitting(false);
      if (signUpError) {
        setError(t.error);
        return;
      }
      setStep("verify");
      return;
    }

    const normalizedPhone = normalizeJordanPhone(identifier);
    if (!normalizedPhone) {
      setSubmitting(false);
      setError(t.invalidPhone);
      return;
    }

    try {
      const { devCode: code } = await requestPhoneOtp(normalizedPhone);
      setDevCode(code ?? null);
      setStep("verify");
    } catch (error) {
      setError(error instanceof Error ? error.message : t.error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDetailsSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void sendDetails();
  };

  // Separate from sendDetails: re-running signUp() for an email that
  // already has a pending confirmation isn't reliable across supabase-js
  // versions, so resending uses Supabase's dedicated resend() endpoint.
  // Phone resend can safely reuse requestPhoneOtp — it always issues a
  // fresh code.
  const resendCode = async () => {
    setError(null);
    setSubmitting(true);
    const supabase = createClient();

    if (mode === "email") {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: identifier,
      });
      setSubmitting(false);
      if (resendError) setError(t.error);
      return;
    }

    const normalizedResendPhone = normalizeJordanPhone(identifier);
    if (!normalizedResendPhone) {
      setSubmitting(false);
      setError(t.invalidPhone);
      return;
    }

    try {
      const { devCode: code } = await requestPhoneOtp(normalizedResendPhone);
      setDevCode(code ?? null);
    } catch (error) {
      setError(error instanceof Error ? error.message : t.error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifySubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    const supabase = createClient();

    if (mode === "email") {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: identifier,
        token: code,
        type: "signup",
      });
      setSubmitting(false);
      if (verifyError) {
        setError(t.error);
        return;
      }
      router.push(`/${locale}/complete-profile`);
      router.refresh();
      return;
    }

    const normalizedPhone = normalizeJordanPhone(identifier);
    if (!normalizedPhone) {
      setSubmitting(false);
      setError(t.invalidPhone);
      return;
    }

    const response = await fetch("/api/auth/phone-signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: normalizedPhone, code, password }),
    });

    if (!response.ok) {
      setSubmitting(false);
      const body = await response.json().catch(() => null);
      setError(body?.error ?? t.error);
      return;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      phone: normalizedPhone,
      password,
    });
    setSubmitting(false);
    if (signInError) {
      setError(t.error);
      return;
    }
    router.push(`/${locale}/complete-profile`);
    router.refresh();
  };

  if (step === "verify") {
    return (
      <AuthCard title={t.title}>
        <AuthNotice message={mode === "email" ? t.codeSentEmail : t.codeSentPhone} />
        {devCode && <AuthNotice message={`${t.devCodeNotice} ${devCode}`} />}
        <form onSubmit={handleVerifySubmit} className="flex flex-col gap-4">
          <AuthField
            label={t.codePlaceholder}
            inputMode="numeric"
            required
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
          <AuthError message={error} />
          <AuthSubmitButton disabled={submitting}>{t.verify}</AuthSubmitButton>
        </form>
        <button
          type="button"
          onClick={() => void resendCode()}
          className="self-start font-body text-sm font-semibold text-pine hover:text-coral-deep"
        >
          {t.resendCode}
        </button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t.title}>
      <form onSubmit={handleDetailsSubmit} className="flex flex-col gap-4">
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
          autoComplete="new-password"
          required
          minLength={6}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <AuthError message={error} />
        <AuthSubmitButton disabled={submitting}>
          {mode === "email" ? t.submit : t.sendCode}
        </AuthSubmitButton>
      </form>

      <button
        type="button"
        onClick={() => setMode(mode === "email" ? "phone" : "email")}
        className="self-start font-body text-sm font-semibold text-pine hover:text-coral-deep"
      >
        {mode === "email" ? t.usePhone : t.useEmail}
      </button>

      <p className="font-body text-sm text-ink/70">
        {t.hasAccount}{" "}
        <Link href={`/${locale}/login`} className="font-semibold text-pine hover:text-coral-deep">
          {t.loginLink}
        </Link>
      </p>
    </AuthCard>
  );
}
