import { createClient } from "@/lib/supabase/server";
import { getLegalPages } from "@/lib/legal";
import { AdminCard } from "@/components/admin/AdminUI";
import { LegalPageForm } from "./LegalPageForm";

const LABELS: Record<string, string> = {
  "privacy-policy": "Privacy Policy",
  "terms-of-service": "Terms of Service",
};

export default async function AdminLegalPagesPage() {
  const supabase = await createClient();
  const pages = await getLegalPages(supabase);

  return (
    <div>
      <h1 className="font-body text-2xl font-bold text-cloud">Legal pages</h1>
      <p className="mt-1 font-body text-sm text-cloud/60">
        Edited here; rendered live at /privacy-policy and /terms-of-service on the storefront.
      </p>

      <div className="mt-6 flex flex-col gap-6">
        {pages.map((page) => (
          <AdminCard key={page.slug}>
            <h2 className="font-body text-lg font-semibold text-cloud">
              {LABELS[page.slug] ?? page.slug}
            </h2>
            <div className="mt-4">
              <LegalPageForm page={page} />
            </div>
          </AdminCard>
        ))}
      </div>
    </div>
  );
}
