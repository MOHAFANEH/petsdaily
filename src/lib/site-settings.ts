import type { SupabaseClient } from "@supabase/supabase-js";

export type DeliveryMode = "always_free" | "free_above_threshold" | "flat_fee";

export interface SiteSettings {
  socialInstagramUrl: string;
  socialFacebookUrl: string;
  /** E.164 digits without "+" (e.g. 962791234567), or "" to hide the link. */
  socialWhatsappNumber: string;
  deliveryMode: DeliveryMode;
  deliveryThreshold: number;
  deliveryFlatFee: number;
  orderCancellationWindowMinutes: number;
  /** Global kill switch for the storefront AI chat assistant. */
  aiChatEnabled: boolean;
  /** Max customer chat messages per day across the whole store. */
  aiChatDailyCap: number;
}

const DEFAULTS: SiteSettings = {
  socialInstagramUrl: "https://instagram.com/petsdaily4",
  socialFacebookUrl: "https://facebook.com",
  socialWhatsappNumber: "",
  deliveryMode: "always_free",
  deliveryThreshold: 25,
  deliveryFlatFee: 2,
  orderCancellationWindowMinutes: 30,
  aiChatEnabled: true,
  aiChatDailyCap: 500,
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
    socialWhatsappNumber: byKey.social_whatsapp_number ?? DEFAULTS.socialWhatsappNumber,
    deliveryMode: isDeliveryMode(byKey.delivery_mode) ? byKey.delivery_mode : DEFAULTS.deliveryMode,
    deliveryThreshold: Number(byKey.delivery_threshold ?? DEFAULTS.deliveryThreshold),
    deliveryFlatFee: Number(byKey.delivery_flat_fee ?? DEFAULTS.deliveryFlatFee),
    orderCancellationWindowMinutes: Number(
      byKey.order_cancellation_window_minutes ?? DEFAULTS.orderCancellationWindowMinutes
    ),
    aiChatEnabled: (byKey.ai_chat_enabled ?? String(DEFAULTS.aiChatEnabled)) === "true",
    aiChatDailyCap: Number(byKey.ai_chat_daily_cap ?? DEFAULTS.aiChatDailyCap),
  };
}
