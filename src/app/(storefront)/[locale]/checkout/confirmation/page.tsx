import { Suspense } from "react";
import { getDictionary, isLocale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { ConfirmationView } from "@/components/checkout/ConfirmationView";

export default async function ConfirmationPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);

  return (
    <Suspense fallback={null}>
      <ConfirmationView locale={locale} dict={dict} />
    </Suspense>
  );
}
