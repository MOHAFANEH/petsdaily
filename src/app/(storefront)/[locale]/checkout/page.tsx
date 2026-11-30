import type { Metadata } from "next";
import { getDictionary, isLocale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { CheckoutForm, type CheckoutPrefill } from "@/components/checkout/CheckoutForm";
import { getProducts } from "@/lib/products";
import { getSiteSettings } from "@/lib/site-settings";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return { title: dict.checkout.title, robots: { index: false, follow: false } };
}

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);
  const supabase = await createClient();
  const [products, settings, prefill] = await Promise.all([
    getProducts(supabase),
    getSiteSettings(supabase),
    loadPrefill(supabase),
  ]);

  return (
    <CheckoutForm locale={locale} dict={dict} products={products} settings={settings} prefill={prefill} />
  );
}

// A logged-in customer's details for the delivery form: their profile name
// (or the name from Google/Facebook sign-in), and the address they saved at
// a previous checkout (or the phone number they signed up with).
async function loadPrefill(supabase: Awaited<ReturnType<typeof createClient>>): Promise<CheckoutPrefill | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("customer_profiles")
    .select("full_name, saved_phone, saved_address, saved_city")
    .eq("user_id", user.id)
    .maybeSingle();

  const meta = user.user_metadata ?? {};
  const metaName = typeof meta.full_name === "string" ? meta.full_name : typeof meta.name === "string" ? meta.name : "";
  // Auth stores phones as 962XXXXXXXXX; show the local 07… form.
  const authPhone = user.phone ? `0${user.phone.replace(/^962/, "")}` : "";

  return {
    fullName: profile?.full_name || metaName,
    phone: profile?.saved_phone || authPhone,
    address: profile?.saved_address ?? "",
    city: profile?.saved_city ?? "",
    hasSavedAddress: Boolean(profile?.saved_address),
  };
}
