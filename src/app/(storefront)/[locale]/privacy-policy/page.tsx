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
  const page = await getLegalPage(supabase, "privacy-policy");
  if (!page) return {};
  return { title: page.title[locale], alternates: localeAlternates(locale, "/privacy-policy") };
}

export default async function PrivacyPolicyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const supabase = await createClient();
  const page = await getLegalPage(supabase, "privacy-policy");
  if (!page) notFound();

  return <LegalPageView locale={locale} page={page} />;
}
