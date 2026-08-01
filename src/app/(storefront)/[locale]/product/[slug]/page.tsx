import type { Metadata } from "next";
import Link from "next/link";
import { dirForLocale, getDictionary, isLocale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { getCategories, getCategory, getProduct, getProducts, getRelatedProducts } from "@/lib/products";
import { createClient } from "@/lib/supabase/server";
import { ProductAddToCart } from "@/components/ProductAddToCart";
import { ProductCard } from "@/components/ProductCard";
import { PriceTag } from "@/components/PriceTag";
import { effectivePrice } from "@/lib/products";
import { SITE_URL, buildKeywords, localeAlternates, openGraphDefaults } from "@/lib/seo";

// DB-backed and admin-editable now — rendered dynamically, no
// generateStaticParams (a product the admin just added is visible right
// away, not only after a rebuild).

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const supabase = await createClient();
  const products = await getProducts(supabase);
  const product = getProduct(products, slug);
  if (!product) return {};

  const name = product.name[locale];
  const description = product.description[locale];
  const path = `/product/${slug}`;

  return {
    title: name,
    description,
    keywords: buildKeywords(locale, [name, `buy ${name} Amman`, `${name} Jordan`]),
    alternates: localeAlternates(locale, path),
    openGraph: openGraphDefaults(locale, name, description, path, product.imageUrl ?? undefined),
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);
  const supabase = await createClient();
  const [categories, products] = await Promise.all([
    getCategories(supabase),
    getProducts(supabase),
  ]);

  const product = getProduct(products, slug);
  if (!product) notFound();

  const category = getCategory(categories, product.category);
  const relatedProducts = getRelatedProducts(products, product);

  // Schema.org Product markup — lets Google show price/availability/rating
  // widgets directly in search results instead of a plain blue link.
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name[locale],
    description: product.description[locale],
    ...(product.imageUrl ? { image: [product.imageUrl] } : {}),
    ...(product.sku ? { sku: product.sku } : {}),
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/${locale}/product/${product.slug}`,
      priceCurrency: "JOD",
      price: effectivePrice(product).toFixed(2),
      availability:
        product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <Link
        href={`/${locale}/shop${category ? `/${category.slug}` : ""}`}
        className="font-body text-sm font-semibold text-pine hover:text-coral-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
      >
        {dirForLocale(locale) === "rtl" ? "→" : "←"} {dict.product.backToShop}
      </Link>

      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <div
          className="blob-card relative flex h-64 items-center justify-center overflow-hidden bg-mist text-7xl sm:h-80"
          aria-hidden="true"
        >
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- Storage-hosted product photo, arbitrary admin-uploaded URL
            <img src={product.imageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            "🐾"
          )}
        </div>

        <div>
          {category && (
            <p className="font-body text-sm font-semibold uppercase tracking-wide text-coral-deep">
              {category.name[locale]}
            </p>
          )}
          <h1 className="mt-2 font-display text-3xl font-bold text-pine sm:text-4xl">
            {product.name[locale]}
          </h1>
          <PriceTag
            product={product}
            currency={dict.featured.currency}
            className="mt-3 block font-display text-2xl font-bold text-ink"
          />

          <div className="mt-6">
            <h2 className="font-body text-sm font-semibold uppercase tracking-wide text-ink/60">
              {dict.product.description}
            </h2>
            <p className="mt-2 font-body text-base text-ink/80">
              {product.description[locale]}
            </p>
          </div>

          <ProductAddToCart
            productSlug={product.slug}
            quantityLabel={dict.product.quantity}
            addToCartLabel={dict.product.addToCart}
            addedLabel={dict.product.added}
            soldOut={product.stock <= 0}
            soldOutLabel={dict.product.soldOut}
          />
        </div>
      </div>

      {relatedProducts.length > 0 && (
        <div className="mt-16">
          <h2 className="font-display text-2xl font-bold text-pine">{dict.product.related}</h2>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {relatedProducts.map((related) => (
              <ProductCard
                key={related.id}
                locale={locale}
                product={related}
                currency={dict.featured.currency}
                addToCartLabel={dict.featured.addToCart}
                addedLabel={dict.product.added}
                soldOutLabel={dict.product.soldOut}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
