import Link from "next/link";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { SiteSettings } from "@/lib/site-settings";

export function SiteFooter({
  locale,
  dict,
  settings,
}: {
  locale: Locale;
  dict: Dictionary;
  settings: SiteSettings;
}) {
  const socials = [
    { label: "Instagram", href: settings.socialInstagramUrl },
    { label: "Facebook", href: settings.socialFacebookUrl },
  ];

  return (
    <footer className="border-t border-pine/10 bg-pine text-cloud">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <p className="font-display text-xl font-bold">PetsDaily</p>
        <p className="mt-2 max-w-md font-body text-sm text-cloud/80">
          {dict.footer.about}
        </p>

        <div className="mt-6 flex items-center gap-4">
          <span className="text-sm font-medium text-cloud/70">
            {dict.footer.follow}
          </span>
          {socials.map((social) => (
            <a
              key={social.label}
              href={social.href}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-cloud/30 px-3 py-1 text-sm transition-colors hover:bg-cloud/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold"
            >
              {social.label}
            </a>
          ))}
        </div>

        <div className="mt-6 flex items-center gap-4 font-body text-sm text-cloud/70">
          <Link href={`/${locale}/privacy-policy`} className="hover:text-cloud hover:underline">
            {dict.footer.privacyPolicy}
          </Link>
          <Link href={`/${locale}/terms-of-service`} className="hover:text-cloud hover:underline">
            {dict.footer.termsOfService}
          </Link>
        </div>

        {/* /80 not /60: at 12px on pine this was 4.36:1, just under the 4.5:1 AA floor. */}
        <p className="mt-8 text-xs text-cloud/80">
          © {new Date().getFullYear()} PetsDaily. {dict.footer.rights}
        </p>
      </div>
    </footer>
  );
}
