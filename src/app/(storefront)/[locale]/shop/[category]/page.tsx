import type { Metadata } from "next";
import { getDictionary, isLocale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import {
  getCategories,
  getCategory,
  getProducts,
  getProductsByCategory,
  isCategorySlug,
} from "@/lib/products";
import { createClient } from "@/lib/supabase/server";
import { ProductCard } from "@/components/ProductCard";
import { CategoryChips } from "@/components/CategoryChips";
import { buildKeywords, localeAlternates, openGraphDefaults } from "@/lib/seo";

// Categories/products are DB-backed and admin-editable now, so this route
// is rendered dynamically (no generateStaticParams) — a category or product
// the admin just added shows up immediately, not only after a rebuild.

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; category: string }>;
}): Promise<Metadata> {
  const { locale, category: categorySlug } = await params;
  if (!isLocale(locale)) return {};
  const supabase = await createClient();
  const categories = await getCategories(supabase);
  if (!isCategorySlug(categories, categorySlug)) return {};
  const category = getCategory(categories, categorySlug);
  if (!category) return {};

  const name = category.name[locale];
  const description =
    locale === "ar"
      ? `تسوّق ${name} — توصيل سريع في عمّان والأردن.`
      : `Shop ${name.toLowerCase()} — fast delivery across Amman and Jordan.`;

  return {
    title: name,
    description,
    keywords: buildKeywords(locale, [name, `${name} Amman`, `${name} Jordan`]),
    alternates: localeAlternates(locale, `/shop/${categorySlug}`),
    openGraph: openGraphDefaults(locale, name, description, `/shop/${categorySlug}`),
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ locale: string; category: string }>;
}) {
  const { locale, category: categorySlug } = await params;
  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);
  const supabase = await createClient();
  const [categories, products] = await Promise.all([
    getCategories(supabase),
    getProducts(supabase),
  ]);

  if (!isCategorySlug(categories, categorySlug)) notFound();
  const category = getCategory(categories, categorySlug);
  if (!category) notFound();

  const categoryProducts = getProductsByCategory(products, categorySlug);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-pine sm:text-4xl">
        {category.emoji} {category.name[locale]}
      </h1>

      <div className="mt-8">
        <CategoryChips locale={locale} dict={dict} categories={categories} active={categorySlug} />
      </div>

      {categoryProducts.length > 0 ? (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {categoryProducts.map((product) => (
            <ProductCard
              key={product.id}
              locale={locale}
              product={product}
              currency={dict.featured.currency}
              addToCartLabel={dict.featured.addToCart}
              addedLabel={dict.product.added}
              soldOutLabel={dict.product.soldOut}
            />
          ))}
        </div>
      ) : (
        <p className="mt-8 font-body text-sm text-ink/70">{dict.shop.empty}</p>
      )}
    </div>
  );
}
