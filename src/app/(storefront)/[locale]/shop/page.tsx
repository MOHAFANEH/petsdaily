import type { Metadata } from "next";
import { getDictionary, isLocale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { filterProductsByQuery, getCategories, getProducts } from "@/lib/products";
import { createClient } from "@/lib/supabase/server";
import { ProductCard } from "@/components/ProductCard";
import { CategoryChips } from "@/components/CategoryChips";
import { SearchBar } from "@/components/SearchBar";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return { title: `${dict.shop.title} — PetsDaily` };
}

export default async function ShopPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { q } = await searchParams;
  const query = q?.trim() ?? "";

  const dict = await getDictionary(locale);
  const supabase = await createClient();
  const [categories, allProducts] = await Promise.all([
    getCategories(supabase),
    getProducts(supabase),
  ]);
  const products = query ? filterProductsByQuery(allProducts, query) : allProducts;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-pine sm:text-4xl">
        {dict.shop.title}
      </h1>
      <p className="mt-2 max-w-md font-body text-base text-ink/80">
        {dict.shop.subtitle}
      </p>

      <div className="mt-6">
        <SearchBar locale={locale} defaultValue={query} placeholder={dict.shop.searchPlaceholder} label={dict.shop.search} />
      </div>

      <div className="mt-8">
        <CategoryChips locale={locale} dict={dict} categories={categories} />
      </div>

      {query && (
        <p className="mt-6 font-body text-sm text-ink/70">
          {products.length > 0
            ? dict.shop.searchResults.replace("{count}", String(products.length)).replace("{query}", query)
            : dict.shop.searchEmpty.replace("{query}", query)}
        </p>
      )}

      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {products.map((product) => (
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
    </div>
  );
}
