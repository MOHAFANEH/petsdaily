import type { Metadata } from "next";
import {
  Baloo_2,
  Baloo_Bhaijaan_2,
  IBM_Plex_Sans_Arabic,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { notFound } from "next/navigation";
import "../../globals.css";
import { dirForLocale, getDictionary, isLocale, locales } from "@/lib/i18n";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { CartProvider } from "@/lib/cart";
import { createClient } from "@/lib/supabase/server";
import { getSiteSettings } from "@/lib/site-settings";
import { SITE_URL, buildKeywords, localeAlternates, openGraphDefaults } from "@/lib/seo";

const baloo = Baloo_2({
  variable: "--font-baloo",
  subsets: ["latin"],
});

const balooArabic = Baloo_Bhaijaan_2({
  variable: "--font-baloo-arabic",
  weight: ["400", "500", "600", "700", "800"],
  subsets: ["arabic"],
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-ibm-plex-arabic",
  weight: ["400", "500", "600", "700"],
  subsets: ["arabic"],
});

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  const title = `PetsDaily — ${dict.hero.title}`;

  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: "%s — PetsDaily" },
    description: dict.hero.subtitle,
    keywords: buildKeywords(locale),
    alternates: localeAlternates(locale, "/"),
    openGraph: openGraphDefaults(locale, title, dict.hero.subtitle, "/"),
    twitter: { card: "summary_large_image", title, description: dict.hero.subtitle },
  };
}

export default async function StorefrontLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dir = dirForLocale(locale);
  const dict = await getDictionary(locale);
  const supabase = await createClient();
  const settings = await getSiteSettings(supabase);

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${baloo.variable} ${balooArabic.variable} ${jakarta.variable} ${plexArabic.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-cloud text-ink">
        <CartProvider>
          <SiteHeader locale={locale} dict={dict} />
          <main className="flex-1">{children}</main>
          <SiteFooter locale={locale} dict={dict} settings={settings} />
          {settings.aiChatEnabled && (
            <ChatWidget
              locale={locale}
              strings={dict.chat}
              currency={dict.featured.currency}
              addToCartLabel={dict.featured.addToCart}
              addedLabel={dict.product.added}
            />
          )}
        </CartProvider>
      </body>
    </html>
  );
}
