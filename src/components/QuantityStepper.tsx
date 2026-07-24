"use client";

import { useState } from "react";

export function QuantityStepper({ label }: { label: string }) {
  const [quantity, setQuantity] = useState(1);

  return (
    <div>
      <span className="block font-body text-sm font-semibold text-ink">
        {label}
      </span>
      <div className="mt-2 inline-flex items-center rounded-full border border-pine/20">
        <button
          type="button"
          aria-label="Decrease quantity"
          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
          className="flex h-10 w-10 items-center justify-center rounded-full text-lg font-semibold text-pine hover:bg-pine/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
        >
          −
        </button>
        <span className="w-8 text-center font-body text-sm font-semibold text-ink" aria-live="polite">
          {quantity}
        </span>
        <button
          type="button"
          aria-label="Increase quantity"
          onClick={() => setQuantity((q) => q + 1)}
          className="flex h-10 w-10 items-center justify-center rounded-full text-lg font-semibold text-pine hover:bg-pine/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
        >
          +
        </button>
      </div>
    </div>
  );
}
