import type { SupabaseClient } from "@supabase/supabase-js";

export type DeliveryMode = "always_free" | "free_above_threshold" | "flat_fee";

export interface SiteSettings {
  socialInstagramUrl: string;
  socialFacebookUrl: string;
  deliveryMode: DeliveryMode;
  deliveryThreshold: number;
  deliveryFlatFee: number;
  orderCancellationWindowMinutes: number;
}

const DEFAULTS: SiteSettings = {
  socialInstagramUrl: "https://instagram.com/petsdaily4",
  socialFacebookUrl: "https://facebook.com",
  deliveryMode: "always_free",
  deliveryThreshold: 25,
  deliveryFlatFee: 2,
  orderCancellationWindowMinutes: 30,
};

function isDeliveryMode(value: string | undefined): value is DeliveryMode {
  return value === "always_free" || value === "free_above_threshold" || value === "flat_fee";
}

export async function getSiteSettings(supabase: SupabaseClient): Promise<SiteSettings> {
  const { data, error } = await supabase.from("site_settings").select("key, value");
  if (error || !data) return DEFAULTS;

  const byKey = Object.fromEntries(data.map((row) => [row.key, row.value]));
  return {
    socialInstagramUrl: byKey.social_instagram_url ?? DEFAULTS.socialInstagramUrl,
    socialFacebookUrl: byKey.social_facebook_url ?? DEFAULTS.socialFacebookUrl,
    deliveryMode: isDeliveryMode(byKey.delivery_mode) ? byKey.delivery_mode : DEFAULTS.deliveryMode,
    deliveryThreshold: Number(byKey.delivery_threshold ?? DEFAULTS.deliveryThreshold),
    deliveryFlatFee: Number(byKey.delivery_flat_fee ?? DEFAULTS.deliveryFlatFee),
    orderCancellationWindowMinutes: Number(
      byKey.order_cancellation_window_minutes ?? DEFAULTS.orderCancellationWindowMinutes
    ),
  };
}
