"use client";

import { useState } from "react";
import { useCart } from "@/lib/cart";
import { cn } from "@/lib/utils";

export function AddToCartButton({
  productSlug,
  label,
  addedLabel,
  disabled,
  disabledLabel,
  className,
}: {
  productSlug: string;
  label: string;
  addedLabel: string;
  disabled?: boolean;
  disabledLabel?: string;
  className?: string;
}) {
  const { addItem } = useCart();
  const [justAdded, setJustAdded] = useState(false);

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        addItem(productSlug, 1);
        setJustAdded(true);
        window.setTimeout(() => setJustAdded(false), 1500);
      }}
      className={cn(
        "rounded-full bg-pine px-4 py-2 font-body text-xs font-semibold text-cloud transition-colors hover:bg-coral-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold disabled:cursor-not-allowed disabled:bg-ink/30 disabled:hover:bg-ink/30",
        className
      )}
    >
      {disabled ? disabledLabel : justAdded ? addedLabel : label}
    </button>
  );
}
