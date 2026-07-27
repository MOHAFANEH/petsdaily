"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Locale } from "@/lib/i18n";

export function OAuthButtons({
  locale,
  googleLabel,
  facebookLabel,
}: {
  locale: Locale;
  googleLabel: string;
  facebookLabel: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  // Google is the one real, fully-wired OAuth provider.
  const signInWithGoogle = async () => {
    const supabase = createClient();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${siteUrl}/auth/callback` },
    });
  };

  // Facebook is a DEMO mock (see src/lib/auth/mock-facebook.ts). It hits our
  // mock route to ensure the fake profile's user exists, then signs in with
  // the returned demo credentials — establishing a real Supabase session so
  // the rest of the app (header, cart merge, checkout) behaves identically
  // to a real OAuth login.
  const signInWithFacebookMock = async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/auth/mock-facebook", { method: "POST" });
      if (!response.ok) return;
      const { email, password } = await response.json();

      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return;

      router.push(`/${locale}`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const buttonClass =
    "rounded-full border border-pine/20 bg-white px-4 py-2.5 font-body text-sm font-semibold text-ink transition-colors hover:bg-pine/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <div className="flex flex-col gap-3">
      <button type="button" onClick={signInWithGoogle} className={buttonClass}>
        {googleLabel}
      </button>
      <button
        type="button"
        onClick={signInWithFacebookMock}
        disabled={busy}
        className={buttonClass}
      >
        {facebookLabel}
      </button>
    </div>
  );
}
