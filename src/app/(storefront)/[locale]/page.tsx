import { getDictionary, isLocale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { BlobCard } from "@/components/BlobCard";
import { PawTrail } from "@/components/PawTrail";

const categories = [
  { key: "dogFood" as const, emoji: "🦴" },
  { key: "catFood" as const, emoji: "🐟" },
  { key: "accessories" as const, emoji: "🦮" },
  { key: "grooming" as const, emoji: "🛁" },
];

const featuredProducts = [
  { id: 1, name: "Salmon & Rice Dog Kibble 12kg", price: 28.5 },
  { id: 2, name: "Grain-Free Cat Pouches (12-pack)", price: 14.0 },
  { id: 3, name: "Reflective Walking Leash", price: 9.5 },
  { id: 4, name: "Oatmeal Grooming Shampoo", price: 7.25 },
];

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);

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
          <button
            type="button"
            className="mt-6 rounded-full bg-coral-deep px-6 py-3 font-body text-sm font-semibold text-white transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
          >
            {dict.hero.cta}
          </button>
        </div>
        <div className="blob-card flex h-48 items-center justify-center bg-mist text-6xl sm:h-64" aria-hidden="true">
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
            <BlobCard key={category.key} className="p-6 text-center">
              <span className="block text-3xl">{category.emoji}</span>
              <span className="mt-3 block font-body text-sm font-semibold text-ink">
                {dict.categories[category.key]}
              </span>
            </BlobCard>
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
            <BlobCard key={product.id} className="flex flex-col p-4">
              <div className="flex h-28 items-center justify-center rounded-2xl bg-mist text-3xl" aria-hidden="true">
                🐾
              </div>
              <p className="mt-3 flex-1 font-body text-sm font-medium text-ink">
                {product.name}
              </p>
              <div className="mt-3 flex items-center justify-between">
                <span className="font-display font-bold text-pine">
                  {product.price.toFixed(2)} {dict.featured.currency}
                </span>
              </div>
              <button
                type="button"
                className="mt-3 rounded-full bg-pine px-4 py-2 font-body text-xs font-semibold text-cloud transition-colors hover:bg-coral-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold"
              >
                {dict.featured.addToCart}
              </button>
            </BlobCard>
          ))}
        </div>
      </section>
    </div>
  );
}
