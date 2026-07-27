"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { Dictionary, Locale } from "@/lib/i18n";
import {
  AuthCard,
  AuthSubmitButton,
  AuthNotice,
} from "@/components/auth/AuthCard";

const AGE_RANGES = [
  "under_18",
  "18_24",
  "25_34",
  "35_44",
  "45_54",
  "55_plus",
] as const;

export function AccountForm({ locale, dict }: { locale: Locale; dict: Dictionary }) {
  const t = dict.account;
  // undefined = still loading; null = logged out
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [ageRange, setAgeRange] = useState<string>("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getUser().then(async ({ data: { user } }) => {
      setUserId(user?.id ?? null);
      if (!user) return;

      const { data } = await supabase
        .from("customer_profiles")
        .select("age_range")
        .eq("user_id", user.id)
        .maybeSingle();
      setAgeRange(data?.age_range ?? "");
    });
  }, []);

  const rangeLabel = (value: string) =>
    ({
      under_18: t.under18,
      "18_24": t.age18to24,
      "25_34": t.age25to34,
      "35_44": t.age35to44,
      "45_54": t.age45to54,
      "55_plus": t.age55plus,
    })[value] ?? value;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!userId) return;
    setBusy(true);
    setSaved(false);

    const supabase = createClient();
    await supabase.from("customer_profiles").upsert({
      user_id: userId,
      age_range: ageRange || null,
      updated_at: new Date().toISOString(),
    });

    setBusy(false);
    setSaved(true);
  };

  if (userId === undefined) {
    return <div className="mx-auto max-w-md px-4 py-12 sm:px-6" />;
  }

  if (userId === null) {
    return (
      <AuthCard title={t.title}>
        <p className="font-body text-sm text-ink/70">{t.loginRequired}</p>
        <Link
          href={`/${locale}/login`}
          className="self-start font-body text-sm font-semibold text-pine hover:text-coral-deep"
        >
          {t.logInLink}
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t.title}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {saved && <AuthNotice message={t.saved} />}
        <label className="flex flex-col gap-1.5">
          <span className="font-body text-sm font-medium text-ink">{t.ageRange}</span>
          <select
            value={ageRange}
            onChange={(event) => setAgeRange(event.target.value)}
            className="rounded-xl border border-pine/20 bg-white px-4 py-2.5 font-body text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
          >
            <option value="">{t.preferNotToSay}</option>
            {AGE_RANGES.map((value) => (
              <option key={value} value={value}>
                {rangeLabel(value)}
              </option>
            ))}
          </select>
          <span className="font-body text-xs text-ink/60">{t.ageRangeHint}</span>
        </label>
        <AuthSubmitButton disabled={busy}>{t.save}</AuthSubmitButton>
      </form>
    </AuthCard>
  );
}
