"use client";

import Link from "next/link";
import { useCart } from "@/lib/cart";
import type { Locale } from "@/lib/i18n";

export function CartLink({ locale, label }: { locale: Locale; label: string }) {
  const { itemCount, isHydrated } = useCart();
  const showBadge = isHydrated && itemCount > 0;

  return (
    <Link
      href={`/${locale}/cart`}
      className="relative rounded-full bg-marigold px-4 py-1.5 text-sm font-semibold text-ink transition-colors hover:bg-coral-deep hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
    >
      {label}
      {showBadge && (
        <span
          aria-hidden="true"
          className="absolute -top-2 -end-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-coral-deep px-1 text-xs font-bold text-white"
        >
          {itemCount}
        </span>
      )}
    </Link>
  );
}
