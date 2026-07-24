"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { Locale } from "@/lib/i18n";

export function AuthStatus({
  locale,
  logInLabel,
  logOutLabel,
}: {
  locale: Locale;
  logInLabel: string;
  logOutLabel: string;
}) {
  const [email, setEmail] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getSession().then(({ data: { session } }) => {
      setEmail(session?.user?.email ?? session?.user?.phone ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setEmail(session?.user?.email ?? session?.user?.phone ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Avoid an SSR/client mismatch: render nothing meaningful until we know.
  if (email === undefined) {
    return <span className="inline-block h-9 w-16" aria-hidden="true" />;
  }

  if (!email) {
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
      title={email}
      className="rounded-full border border-pine/20 px-4 py-1.5 font-body text-sm font-semibold text-pine transition-colors hover:bg-pine/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
    >
      {logOutLabel}
    </button>
  );
}
