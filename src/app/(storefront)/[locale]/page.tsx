import Link from "next/link";
import { getDictionary, isLocale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { BlobCard } from "@/components/BlobCard";
import { PawTrail } from "@/components/PawTrail";
import { ProductCard } from "@/components/ProductCard";
import { getCategories, getProducts } from "@/lib/products";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);
  const supabase = await createClient();
  const [categories, products] = await Promise.all([
    getCategories(supabase),
    getProducts(supabase),
  ]);
  const featuredProducts = products.slice(0, 4);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      {/* Hero */}
      <section className="blob-card grid items-center gap-8 bg-marigold/15 p-8 sm:p-12 md:grid-cols-2">
        <div>
          <p className="font-body text-sm font-semibold uppercase tracking-wide text-coral-deep">
            {dict.hero.eyebrow}
          </p>
          <h1 className="mt-3 font-display text-4xl font-bold leading-tight text-pine sm:text-5xl">
            {dict.hero.title}
          </h1>
          <p className="mt-4 max-w-md font-body text-base text-ink/80">
            {dict.hero.subtitle}
          </p>
          <Link
            href={`/${locale}/shop`}
            className="mt-6 inline-block rounded-full bg-coral-deep px-6 py-3 font-body text-sm font-semibold text-white transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
          >
            {dict.hero.cta}
          </Link>
        </div>
        <div
          className="blob-card flex h-48 items-center justify-center bg-mist text-6xl sm:h-64"
          aria-hidden="true"
        >
          🐾
        </div>
      </section>

      <div className="my-10">
        <PawTrail />
      </div>

      {/* Categories */}
      <section>
        <h2 className="font-display text-2xl font-bold text-pine">
          {dict.categories.title}
        </h2>
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {categories.map((category) => (
            <Link key={category.slug} href={`/${locale}/shop/${category.slug}`}>
              <BlobCard className="p-6 text-center transition-transform hover:scale-[1.03]">
                <span className="block text-3xl">{category.emoji}</span>
                <span className="mt-3 block font-body text-sm font-semibold text-ink">
                  {category.name[locale]}
                </span>
              </BlobCard>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured products */}
      <section className="mt-16">
        <h2 className="font-display text-2xl font-bold text-pine">
          {dict.featured.title}
        </h2>
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {featuredProducts.map((product) => (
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
      </section>
    </div>
  );
}
