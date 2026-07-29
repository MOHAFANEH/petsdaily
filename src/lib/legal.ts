import type { SupabaseClient } from "@supabase/supabase-js";

export type LegalSlug = "privacy-policy" | "terms-of-service";

export interface LegalPage {
  slug: LegalSlug;
  title: { en: string; ar: string };
  body: { en: string; ar: string };
  updatedAt: string;
}

interface LegalPageRow {
  slug: string;
  title_en: string;
  title_ar: string;
  body_en: string;
  body_ar: string;
  updated_at: string;
}

function mapLegalPage(row: LegalPageRow): LegalPage {
  return {
    slug: row.slug as LegalSlug,
    title: { en: row.title_en, ar: row.title_ar },
    body: { en: row.body_en, ar: row.body_ar },
    updatedAt: row.updated_at,
  };
}

export async function getLegalPage(supabase: SupabaseClient, slug: LegalSlug): Promise<LegalPage | null> {
  const { data, error } = await supabase
    .from("legal_pages")
    .select("slug, title_en, title_ar, body_en, body_ar, updated_at")
    .eq("slug", slug)
    .maybeSingle();

  if (error || !data) return null;
  return mapLegalPage(data);
}

export async function getLegalPages(supabase: SupabaseClient): Promise<LegalPage[]> {
  const { data, error } = await supabase
    .from("legal_pages")
    .select("slug, title_en, title_ar, body_en, body_ar, updated_at")
    .order("slug", { ascending: true });

  if (error || !data) return [];
  return data.map(mapLegalPage);
}
