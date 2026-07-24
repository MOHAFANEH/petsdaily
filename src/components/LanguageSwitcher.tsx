"use client";

import { usePathname, useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n";

const labels: Record<Locale, string> = {
  en: "العربية",
  ar: "English",
};

const targets: Record<Locale, Locale> = {
  en: "ar",
  ar: "en",
};

export function LanguageSwitcher({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const router = useRouter();

  const target = targets[locale];
  const rest = pathname?.replace(`/${locale}`, "") ?? "";

  return (
    <button
      type="button"
      onClick={() => router.push(`/${target}${rest}`)}
      className="rounded-full border border-pine/20 px-4 py-1.5 text-sm font-medium text-pine transition-colors hover:bg-pine/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
    >
      {labels[locale]}
    </button>
  );
}
