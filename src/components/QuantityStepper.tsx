"use client";

export function QuantityStepper({
  label,
  quantity,
  onChange,
  min = 1,
}: {
  label: string;
  quantity: number;
  onChange: (quantity: number) => void;
  min?: number;
}) {
  return (
    <div>
      <span className="block font-body text-sm font-semibold text-ink">
        {label}
      </span>
      <div className="mt-2 inline-flex items-center rounded-full border border-pine/20">
        <button
          type="button"
          aria-label="Decrease quantity"
          onClick={() => onChange(Math.max(min, quantity - 1))}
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
          onClick={() => onChange(quantity + 1)}
          className="flex h-10 w-10 items-center justify-center rounded-full text-lg font-semibold text-pine hover:bg-pine/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
        >
          +
        </button>
      </div>
    </div>
  );
}
