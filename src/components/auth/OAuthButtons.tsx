"use client";

import { createClient } from "@/lib/supabase/client";

export function OAuthButtons({
  googleLabel,
  facebookLabel,
}: {
  googleLabel: string;
  facebookLabel: string;
}) {
  const signIn = async (provider: "google" | "facebook") => {
    const supabase = createClient();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;
    await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${siteUrl}/auth/callback` },
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={() => signIn("google")}
        className="rounded-full border border-pine/20 bg-white px-4 py-2.5 font-body text-sm font-semibold text-ink transition-colors hover:bg-pine/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
      >
        {googleLabel}
      </button>
      <button
        type="button"
        onClick={() => signIn("facebook")}
        className="rounded-full border border-pine/20 bg-white px-4 py-2.5 font-body text-sm font-semibold text-ink transition-colors hover:bg-pine/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
      >
        {facebookLabel}
      </button>
    </div>
  );
}
