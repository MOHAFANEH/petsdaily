import Link from "next/link";
import type { Locale } from "@/lib/i18n";
import type { Product } from "@/lib/products";
import { BlobCard } from "@/components/BlobCard";
import { AddToCartButton } from "@/components/AddToCartButton";

export function ProductCard({
  locale,
  product,
  currency,
  addToCartLabel,
  addedLabel,
}: {
  locale: Locale;
  product: Product;
  currency: string;
  addToCartLabel: string;
  addedLabel: string;
}) {
  return (
    <BlobCard className="flex flex-col p-4">
      <Link
        href={`/${locale}/product/${product.slug}`}
        className="flex flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
      >
        <div
          className="flex h-28 items-center justify-center rounded-2xl bg-mist text-3xl"
          aria-hidden="true"
        >
          🐾
        </div>
        <p className="mt-3 flex-1 font-body text-sm font-medium text-ink">
          {product.name[locale]}
        </p>
        <span className="mt-3 font-display font-bold text-pine">
          {product.price.toFixed(2)} {currency}
        </span>
      </Link>
      <AddToCartButton
        productSlug={product.slug}
        label={addToCartLabel}
        addedLabel={addedLabel}
        className="mt-3"
      />
    </BlobCard>
  );
}
