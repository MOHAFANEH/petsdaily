import Link from "next/link";
import type { Locale } from "@/lib/i18n";
import type { Product } from "@/lib/products";
import { BlobCard } from "@/components/BlobCard";
import { AddToCartButton } from "@/components/AddToCartButton";
import { PriceTag } from "@/components/PriceTag";

export function ProductCard({
  locale,
  product,
  currency,
  addToCartLabel,
  addedLabel,
  soldOutLabel,
}: {
  locale: Locale;
  product: Product;
  currency: string;
  addToCartLabel: string;
  addedLabel: string;
  soldOutLabel: string;
}) {
  const isSoldOut = product.stock <= 0;

  return (
    <BlobCard className="flex flex-col p-4">
      <Link
        href={`/${locale}/product/${product.slug}`}
        className="flex flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
      >
        <div
          className="relative flex h-28 items-center justify-center overflow-hidden rounded-2xl bg-mist text-3xl"
          aria-hidden="true"
        >
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- Storage-hosted product photo, arbitrary admin-uploaded URL
            <img src={product.imageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            "🐾"
          )}
          {isSoldOut && (
            <span className="absolute inset-x-2 top-2 rounded-full bg-ink/80 px-2 py-1 text-center font-body text-xs font-semibold text-cloud">
              {soldOutLabel}
            </span>
          )}
        </div>
        <p className="mt-3 flex-1 font-body text-sm font-medium text-ink">
          {product.name[locale]}
        </p>
        <PriceTag product={product} currency={currency} className="mt-3 font-display font-bold text-pine" />
      </Link>
      <AddToCartButton
        productSlug={product.slug}
        label={addToCartLabel}
        addedLabel={addedLabel}
        disabled={isSoldOut}
        disabledLabel={soldOutLabel}
        className="mt-3"
      />
    </BlobCard>
  );
}
