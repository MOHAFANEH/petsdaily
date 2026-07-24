import type { Metadata } from "next";
import { getDictionary, isLocale, locales } from "@/lib/i18n";
import { notFound } from "next/navigation";
import {
  categories,
  getCategory,
  getProductsByCategory,
  isCategorySlug,
} from "@/lib/products";
import { ProductCard } from "@/components/ProductCard";
import { CategoryChips } from "@/components/CategoryChips";

export function generateStaticParams() {
  return locales.flatMap((locale) =>
    categories.map((category) => ({ locale, category: category.slug }))
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; category: string }>;
}): Promise<Metadata> {
  const { locale, category: categorySlug } = await params;
  if (!isLocale(locale) || !isCategorySlug(categorySlug)) return {};
  const dict = await getDictionary(locale);
  const category = getCategory(categorySlug);
  if (!category) return {};
  return { title: `${dict.categories[category.dictKey]} — PetsDaily` };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ locale: string; category: string }>;
}) {
  const { locale, category: categorySlug } = await params;
  if (!isLocale(locale) || !isCategorySlug(categorySlug)) notFound();

  const dict = await getDictionary(locale);
  const category = getCategory(categorySlug);
  if (!category) notFound();

  const categoryProducts = getProductsByCategory(categorySlug);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-pine sm:text-4xl">
        {category.emoji} {dict.categories[category.dictKey]}
      </h1>

      <div className="mt-8">
        <CategoryChips locale={locale} dict={dict} active={categorySlug} />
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
            />
          ))}
        </div>
      ) : (
        <p className="mt-8 font-body text-sm text-ink/70">{dict.shop.empty}</p>
      )}
    </div>
  );
}
