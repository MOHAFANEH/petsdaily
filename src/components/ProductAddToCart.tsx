"use client";

import { useState } from "react";
import { useCart } from "@/lib/cart";
import { QuantityStepper } from "@/components/QuantityStepper";

export function ProductAddToCart({
  productSlug,
  quantityLabel,
  addToCartLabel,
  addedLabel,
}: {
  productSlug: string;
  quantityLabel: string;
  addToCartLabel: string;
  addedLabel: string;
}) {
  const { addItem } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  return (
    <div className="mt-8 flex flex-wrap items-end gap-4">
      <QuantityStepper label={quantityLabel} quantity={quantity} onChange={setQuantity} />
      <button
        type="button"
        onClick={() => {
          addItem(productSlug, quantity);
          setJustAdded(true);
          window.setTimeout(() => setJustAdded(false), 1500);
        }}
        className="rounded-full bg-coral-deep px-6 py-3 font-body text-sm font-semibold text-white transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
      >
        {justAdded ? addedLabel : addToCartLabel}
      </button>
    </div>
  );
}
