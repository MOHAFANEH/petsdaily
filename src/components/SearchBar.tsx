"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// A plain GET-able form (works even if JS is slow to hydrate) that always
// lands on the all-products shop page — search results can span multiple
// categories, so staying on a single category page while searching would
// silently hide matches instead of just not finding them.
export function SearchBar({
  locale,
  defaultValue,
  placeholder,
  label,
}: {
  locale: string;
  defaultValue?: string;
  placeholder: string;
  label: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(defaultValue ?? "");

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = value.trim();
    router.push(trimmed ? `/${locale}/shop?q=${encodeURIComponent(trimmed)}` : `/${locale}/shop`);
  };

  return (
    <form onSubmit={handleSubmit} role="search" className="flex max-w-md gap-2">
      <label className="sr-only" htmlFor="product-search">
        {label}
      </label>
      <input
        id="product-search"
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 rounded-xl border border-pine/20 bg-white px-4 py-2.5 font-body text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
      />
      <button
        type="submit"
        className="shrink-0 rounded-xl bg-pine px-4 py-2.5 font-body text-sm font-semibold text-cloud transition-colors hover:bg-coral-deep"
      >
        {label}
      </button>
    </form>
  );
}
