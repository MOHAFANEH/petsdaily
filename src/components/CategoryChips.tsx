import Link from "next/link";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { Category, CategorySlug } from "@/lib/products";
import { cn } from "@/lib/utils";

export function CategoryChips({
  locale,
  dict,
  categories,
  active,
}: {
  locale: Locale;
  dict: Dictionary;
  categories: Category[];
  active?: CategorySlug;
}) {
  const chipClass = (isActive: boolean) =>
    cn(
      "rounded-full border px-4 py-2 font-body text-sm font-semibold transition-colors",
      isActive
        ? "border-pine bg-pine text-cloud"
        : "border-pine/20 bg-white text-ink hover:border-pine/40"
    );

  return (
    <div className="flex flex-wrap gap-3">
      <Link href={`/${locale}/shop`} className={chipClass(!active)}>
        {dict.shop.allCategories}
      </Link>
      {categories.map((category) => (
        <Link
          key={category.slug}
          href={`/${locale}/shop/${category.slug}`}
          className={chipClass(active === category.slug)}
        >
          {category.emoji} {category.name[locale]}
        </Link>
      ))}
    </div>
  );
}
