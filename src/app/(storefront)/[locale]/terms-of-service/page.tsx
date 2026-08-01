import type { Metadata } from "next";
import { isLocale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { getLegalPage } from "@/lib/legal";
import { createClient } from "@/lib/supabase/server";
import { LegalPageView } from "@/components/LegalPageView";
import { localeAlternates } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const supabase = await createClient();
  const page = await getLegalPage(supabase, "terms-of-service");
  if (!page) return {};
  return { title: page.title[locale], alternates: localeAlternates(locale, "/terms-of-service") };
}

export default async function TermsOfServicePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const supabase = await createClient();
  const page = await getLegalPage(supabase, "terms-of-service");
  if (!page) notFound();

  return <LegalPageView locale={locale} page={page} />;
}
