import Link from "next/link";
import type { Dictionary, Locale } from "@/lib/i18n";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { CartLink } from "@/components/CartLink";
import { AuthStatus } from "@/components/auth/AuthStatus";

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
          <Link className="hover:text-coral-deep" href={`/${locale}/account`}>
            {dict.nav.account}
          </Link>
          <Link className="hover:text-coral-deep" href={`/${locale}/orders`}>
            {dict.orders.title}
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          <LanguageSwitcher locale={locale} />
          <AuthStatus
            locale={locale}
            logInLabel={dict.auth.logIn}
            logOutLabel={dict.auth.logOut}
          />
          <CartLink locale={locale} label={dict.nav.cart} />
        </div>
      </div>
    </header>
  );
}
