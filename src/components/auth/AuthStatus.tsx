"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { Locale } from "@/lib/i18n";
import type { User } from "@supabase/supabase-js";

// Prefer an OAuth/profile display name (e.g. the mock Facebook user's
// full_name) when present, then fall back to email, then phone. Coalesce on
// truthiness, NOT `??`: a phone-only user has email === "" (empty string, not
// null), which `??` would keep and misread as "logged out".
function displayName(user: User | undefined | null): string | null {
  if (!user) return null;
  const meta = user.user_metadata ?? {};
  const metaName =
    typeof meta.full_name === "string"
      ? meta.full_name
      : typeof meta.name === "string"
        ? meta.name
        : "";
  return metaName || user.email || user.phone || null;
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

    // Idempotent and cheap (a no-op update when nothing matches a guest
    // order), so firing it on every session load — rather than only once
    // at signup — also catches accounts created before this feature shipped
    // and any guest order placed between visits.
    const claimGuestOrders = () => {
      fetch("/api/auth/claim-guest-orders", { method: "POST" }).catch(() => {});
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      setIdentity(displayName(session?.user));
      if (session?.user) claimGuestOrders();
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setIdentity(displayName(session?.user));
      if (session?.user) claimGuestOrders();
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
