import type { Metadata } from "next";
import type { Locale } from "@/lib/i18n";

// Falls back to the deployed vercel.app URL rather than localhost, so a
// build that forgets to set this env var still produces valid (if
// wrong-domain) canonical/OG URLs instead of ones pointing at localhost.
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://petsdaily.vercel.app";

// General, always-relevant search terms for a pet-supplies shop in Amman —
// appended to page-specific keywords everywhere below rather than
// duplicated at each call site.
const BASE_KEYWORDS: Record<Locale, string[]> = {
  en: [
    "pet supplies Amman",
    "pet shop Jordan",
    "cat food Amman",
    "dog food Jordan",
    "pet shampoo",
    "pet accessories Amman",
    "online pet store Jordan",
  ],
  ar: [
    "متجر حيوانات أليفة عمان",
    "طعام قطط الأردن",
    "طعام كلاب عمان",
    "شامبو حيوانات أليفة",
    "اكسسوارات حيوانات أليفة",
    "متجر بيتس ديلي",
  ],
};

// hreflang alternates so Google serves the Arabic page to Arabic searchers
// and the English page to English searchers, instead of picking one
// arbitrarily and treating the other as a near-duplicate.
export function localeAlternates(locale: Locale, path: string): Metadata["alternates"] {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return {
    canonical: `${SITE_URL}/${locale}${clean}`,
    languages: {
      en: `${SITE_URL}/en${clean}`,
      ar: `${SITE_URL}/ar${clean}`,
      "x-default": `${SITE_URL}/en${clean}`,
    },
  };
}

export function buildKeywords(locale: Locale, extra: string[] = []): string[] {
  return [...extra, ...BASE_KEYWORDS[locale]];
}

export function openGraphDefaults(locale: Locale, title: string, description: string, path: string, image?: string) {
  return {
    title,
    description,
    url: `${SITE_URL}/${locale}${path.startsWith("/") ? path : `/${path}`}`,
    siteName: "PetsDaily",
    locale: locale === "ar" ? "ar_JO" : "en_US",
    type: "website" as const,
    ...(image ? { images: [{ url: image }] } : {}),
  };
}
