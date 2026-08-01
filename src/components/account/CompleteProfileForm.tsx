"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Dictionary, Locale } from "@/lib/i18n";
import { AGE_RANGES, ageRangeLabel } from "@/lib/age-ranges";
import {
  AuthCard,
  AuthField,
  AuthSubmitButton,
  AuthError,
} from "@/components/auth/AuthCard";

// Reached right after signup (both phone and email — see SignupForm) and
// blocks the shop until name/gender/age range are filled in. If the
// customer already has all three (e.g. they refresh this page after
// completing it once), skip straight to the homepage instead of asking
// again.
export function CompleteProfileForm({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const router = useRouter();
  const t = dict.completeProfile;

  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [fullName, setFullName] = useState("");
  const [gender, setGender] = useState<"" | "male" | "female">("");
  const [ageRange, setAgeRange] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) {
        setUserId(null);
        router.replace(`/${locale}/login`);
        return;
      }

      const { data } = await supabase
        .from("customer_profiles")
        .select("full_name, gender, age_range")
        .eq("user_id", user.id)
        .maybeSingle();

      if (data?.full_name && data?.gender && data?.age_range) {
        router.replace(`/${locale}`);
        return;
      }

      setUserId(user.id);
    });
  }, [locale, router]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!userId || !fullName.trim() || !gender || !ageRange) return;

    setSubmitting(true);
    setError(null);

    const supabase = createClient();
    const { error: upsertError } = await supabase.from("customer_profiles").upsert({
      user_id: userId,
      full_name: fullName.trim(),
      gender,
      age_range: ageRange,
      updated_at: new Date().toISOString(),
    });

    setSubmitting(false);
    if (upsertError) {
      setError(t.error);
      return;
    }

    router.push(`/${locale}`);
    router.refresh();
  };

  if (userId === undefined || userId === null) {
    return <div className="mx-auto max-w-md px-4 py-12 sm:px-6" />;
  }

  const canSubmit = fullName.trim().length > 0 && !!gender && !!ageRange;

  return (
    <AuthCard title={t.title}>
      <p className="-mt-2 font-body text-sm text-ink/70">{t.subtitle}</p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AuthField
          label={t.name}
          required
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
        />

        <label className="flex flex-col gap-1.5">
          <span className="font-body text-sm font-medium text-ink">{t.gender}</span>
          <select
            required
            value={gender}
            onChange={(event) => setGender(event.target.value as "male" | "female")}
            className="rounded-xl border border-pine/20 bg-white px-4 py-2.5 font-body text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
          >
            <option value="" disabled>
              {t.gender}
            </option>
            <option value="male">{t.male}</option>
            <option value="female">{t.female}</option>
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-body text-sm font-medium text-ink">{t.ageRange}</span>
          <select
            required
            value={ageRange}
            onChange={(event) => setAgeRange(event.target.value)}
            className="rounded-xl border border-pine/20 bg-white px-4 py-2.5 font-body text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
          >
            <option value="" disabled>
              {t.selectAgeRange}
            </option>
            {AGE_RANGES.map((value) => (
              <option key={value} value={value}>
                {ageRangeLabel(dict.account, value)}
              </option>
            ))}
          </select>
        </label>

        <AuthError message={error} />
        <AuthSubmitButton disabled={submitting || !canSubmit}>{t.continue}</AuthSubmitButton>
      </form>
    </AuthCard>
  );
}
