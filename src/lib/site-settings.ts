import type { SupabaseClient } from "@supabase/supabase-js";

export interface SiteSettings {
  socialInstagramUrl: string;
  socialFacebookUrl: string;
}

const DEFAULTS: SiteSettings = {
  socialInstagramUrl: "https://instagram.com/petsdaily4",
  socialFacebookUrl: "https://facebook.com",
};

export async function getSiteSettings(supabase: SupabaseClient): Promise<SiteSettings> {
  const { data, error } = await supabase.from("site_settings").select("key, value");
  if (error || !data) return DEFAULTS;

  const byKey = Object.fromEntries(data.map((row) => [row.key, row.value]));
  return {
    socialInstagramUrl: byKey.social_instagram_url ?? DEFAULTS.socialInstagramUrl,
    socialFacebookUrl: byKey.social_facebook_url ?? DEFAULTS.socialFacebookUrl,
  };
}
