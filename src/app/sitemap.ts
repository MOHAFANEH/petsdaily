import type { MetadataRoute } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCategories, getProducts } from "@/lib/products";
import { locales } from "@/lib/i18n";
import { SITE_URL } from "@/lib/seo";

// Static + all live product/category pages, in both locales. Uses the
// service-role client (not the cookie-scoped request client) since this
// route has no incoming user session to read RLS against, and the data
// here — active products/categories — is public anyway.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = createAdminClient();
  const [categories, products] = await Promise.all([getCategories(supabase), getProducts(supabase)]);

  const staticPaths = ["", "/shop", "/about", "/contact", "/privacy-policy", "/terms-of-service"];

  const entries: MetadataRoute.Sitemap = [];
  for (const locale of locales) {
    for (const path of staticPaths) {
      entries.push({ url: `${SITE_URL}/${locale}${path}`, changeFrequency: "weekly" });
    }
    for (const category of categories) {
      entries.push({ url: `${SITE_URL}/${locale}/shop/${category.slug}`, changeFrequency: "weekly" });
    }
    for (const product of products) {
      entries.push({
        url: `${SITE_URL}/${locale}/product/${product.slug}`,
        changeFrequency: "weekly",
      });
    }
  }

  return entries;
}
