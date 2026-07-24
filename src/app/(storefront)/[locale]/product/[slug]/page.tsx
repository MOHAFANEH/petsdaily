import type { Metadata } from "next";
import Link from "next/link";
import { dirForLocale, getDictionary, isLocale, locales } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { getCategory, getProduct, products } from "@/lib/products";
import { QuantityStepper } from "@/components/QuantityStepper";

export function generateStaticParams() {
  return locales.flatMap((locale) =>
    products.map((product) => ({ locale, slug: product.slug }))
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const product = getProduct(slug);
  if (!product) return {};
  return {
    title: `${product.name[locale]} — PetsDaily`,
    description: product.description[locale],
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();

  const product = getProduct(slug);
  if (!product) notFound();

  const dict = await getDictionary(locale);
  const category = getCategory(product.category);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <Link
        href={`/${locale}/shop${category ? `/${category.slug}` : ""}`}
        className="font-body text-sm font-semibold text-pine hover:text-coral-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
      >
        {dirForLocale(locale) === "rtl" ? "→" : "←"} {dict.product.backToShop}
      </Link>

      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <div
          className="blob-card flex h-64 items-center justify-center bg-mist text-7xl sm:h-80"
          aria-hidden="true"
        >
          🐾
        </div>

        <div>
          {category && (
            <p className="font-body text-sm font-semibold uppercase tracking-wide text-coral-deep">
              {dict.categories[category.dictKey]}
            </p>
          )}
          <h1 className="mt-2 font-display text-3xl font-bold text-pine sm:text-4xl">
            {product.name[locale]}
          </h1>
          <p className="mt-3 font-display text-2xl font-bold text-ink">
            {product.price.toFixed(2)} {dict.featured.currency}
          </p>

          <div className="mt-6">
            <h2 className="font-body text-sm font-semibold uppercase tracking-wide text-ink/60">
              {dict.product.description}
            </h2>
            <p className="mt-2 font-body text-base text-ink/80">
              {product.description[locale]}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-end gap-4">
            <QuantityStepper label={dict.product.quantity} />
            <button
              type="button"
              className="rounded-full bg-coral-deep px-6 py-3 font-body text-sm font-semibold text-white transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
            >
              {dict.product.addToCart}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
