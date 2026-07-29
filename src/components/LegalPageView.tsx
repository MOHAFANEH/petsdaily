import type { Locale } from "@/lib/i18n";
import type { LegalPage } from "@/lib/legal";

export function LegalPageView({ locale, page }: { locale: Locale; page: LegalPage }) {
  const paragraphs = page.body[locale].split(/\n\s*\n/);

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-pine sm:text-4xl">{page.title[locale]}</h1>
      <div className="mt-8 flex flex-col gap-4">
        {paragraphs.map((paragraph, index) => (
          <p key={index} className="whitespace-pre-line font-body text-base leading-relaxed text-ink/80">
            {paragraph}
          </p>
        ))}
      </div>
    </div>
  );
}
