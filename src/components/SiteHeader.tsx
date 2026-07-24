import Link from "next/link";
import type { Dictionary, Locale } from "@/lib/i18n";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

export function SiteHeader({
  locale,
  dict,
}: {
  locale: Locale;
  dict: Dictionary;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-pine/10 bg-cloud/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link
          href={`/${locale}`}
          className="font-display text-2xl font-bold text-pine focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
        >
          PetsDaily
        </Link>

        <nav className="hidden items-center gap-6 font-body text-sm font-medium text-ink md:flex">
          <Link className="hover:text-coral-deep" href={`/${locale}`}>
            {dict.nav.home}
          </Link>
          <Link className="hover:text-coral-deep" href={`/${locale}/shop`}>
            {dict.nav.shop}
          </Link>
          <Link className="hover:text-coral-deep" href={`/${locale}/about`}>
            {dict.nav.about}
          </Link>
          <Link className="hover:text-coral-deep" href={`/${locale}/contact`}>
            {dict.nav.contact}
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          <LanguageSwitcher locale={locale} />
          <Link
            href={`/${locale}/cart`}
            className="rounded-full bg-marigold px-4 py-1.5 text-sm font-semibold text-ink transition-colors hover:bg-coral-deep hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine"
          >
            {dict.nav.cart}
          </Link>
        </div>
      </div>
    </header>
  );
}
