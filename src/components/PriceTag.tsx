import { hasDiscount, type Product } from "@/lib/products";

// Shared by every place a product's price renders — grid cards, detail
// page, cart lines, related products — so "strikethrough original + bold
// red discount" can't drift between them. Money math (cart totals,
// checkout) never uses this component; it reads effectivePrice() directly.
export function PriceTag({
  product,
  currency,
  className = "",
}: {
  product: Pick<Product, "price" | "discountPrice">;
  currency: string;
  className?: string;
}) {
  if (!hasDiscount(product)) {
    return (
      <span className={className}>
        {product.price.toFixed(2)} {currency}
      </span>
    );
  }

  return (
    <div>
      <div className="text-sm text-ink/50 line-through">
        {product.price.toFixed(2)} {currency}
      </div>
      <div className={`${className} font-bold text-coral-deep`}>
        {product.discountPrice!.toFixed(2)} {currency}
      </div>
    </div>
  );
}
