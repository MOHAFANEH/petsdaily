"use client";

import { useState } from "react";
import { useCart } from "@/lib/cart";
import { cn } from "@/lib/utils";

export function AddToCartButton({
  productSlug,
  label,
  addedLabel,
  className,
}: {
  productSlug: string;
  label: string;
  addedLabel: string;
  className?: string;
}) {
  const { addItem } = useCart();
  const [justAdded, setJustAdded] = useState(false);

  return (
    <button
      type="button"
      onClick={() => {
        addItem(productSlug, 1);
        setJustAdded(true);
        window.setTimeout(() => setJustAdded(false), 1500);
      }}
      className={cn(
        "rounded-full bg-pine px-4 py-2 font-body text-xs font-semibold text-cloud transition-colors hover:bg-coral-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold",
        className
      )}
    >
      {justAdded ? addedLabel : label}
    </button>
  );
}
