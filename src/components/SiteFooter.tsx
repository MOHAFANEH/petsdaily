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
    { label: "Instagram", href: settings.socialInstagramUrl, icon: <InstagramIcon /> },
    { label: "Facebook", href: settings.socialFacebookUrl, icon: <FacebookIcon /> },
    settings.socialWhatsappNumber
      ? {
          label: "WhatsApp",
          href: `https://wa.me/${settings.socialWhatsappNumber}`,
          icon: <WhatsAppIcon />,
        }
      : null,
  ].filter((social) => social !== null);

  return (
    <footer className="border-t border-pine/10 bg-pine text-cloud">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <p className="font-display text-xl font-bold">PetsDaily</p>
        <p className="mt-2 max-w-md font-body text-sm text-cloud/80">
          {dict.footer.about}
        </p>

        <div className="mt-6 flex items-center gap-3">
          <span className="text-sm font-medium text-cloud/70">
            {dict.footer.follow}
          </span>
          {socials.map((social) => (
            <a
              key={social.label}
              href={social.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={social.label}
              title={social.label}
              className="flex size-10 items-center justify-center rounded-full border border-cloud/30 transition-colors hover:border-marigold hover:bg-cloud/10 hover:text-marigold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold"
            >
              {social.icon}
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

// Outline icons drawn on a 24x24 grid in currentColor, so they pick up the
// footer text color and the marigold hover state.
const iconProps = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

function InstagramIcon() {
  return (
    <svg {...iconProps}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.75" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg {...iconProps}>
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg {...iconProps}>
      <path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.3z" />
      <path d="M9.2 8.6c.2-.5.5-.6.8-.6h.5c.2 0 .4.1.5.4l.6 1.5c.1.2 0 .5-.1.6l-.5.6c-.1.1-.1.3 0 .5.6 1 1.4 1.8 2.4 2.3.2.1.4.1.5 0l.6-.6c.2-.2.4-.2.6-.1l1.5.7c.2.1.3.3.3.5v.4c0 .4-.2.8-.6 1-.6.3-1.4.4-2.3.1-2-.7-3.7-2.4-4.5-4.4-.3-.9-.3-1.7.1-2.4z" fill="currentColor" stroke="none" />
    </svg>
  );
}
