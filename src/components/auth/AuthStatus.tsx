"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { Locale } from "@/lib/i18n";
import type { User } from "@supabase/supabase-js";

// A phone-only user has email === "" (empty string, not null), so `email ??
// phone` would keep the empty string and read as "logged out". Coalesce on
// truthiness instead of nullishness.
function displayName(user: User | undefined | null): string | null {
  if (!user) return null;
  return user.email || user.phone || null;
}

export function AuthStatus({
  locale,
  logInLabel,
  logOutLabel,
}: {
  locale: Locale;
  logInLabel: string;
  logOutLabel: string;
}) {
  // undefined = still loading; null = logged out; string = logged in
  const [identity, setIdentity] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getSession().then(({ data: { session } }) => {
      setIdentity(displayName(session?.user));
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setIdentity(displayName(session?.user));
    });

    return () => subscription.unsubscribe();
  }, []);

  // Avoid an SSR/client mismatch: render nothing meaningful until we know.
  if (identity === undefined) {
    return <span className="inline-block h-9 w-16" aria-hidden="true" />;
  }

  if (!identity) {
    return (
      <Link
        href={`/${locale}/login`}
        className="rounded-full border border-pine/20 px-4 py-1.5 font-body text-sm font-semibold text-pine transition-colors hover:bg-pine/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
      >
        {logInLabel}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={async () => {
        const supabase = createClient();
        await supabase.auth.signOut();
      }}
      title={identity}
      className="rounded-full border border-pine/20 px-4 py-1.5 font-body text-sm font-semibold text-pine transition-colors hover:bg-pine/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
    >
      {logOutLabel}
    </button>
  );
}
