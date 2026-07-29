"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { LegalPage } from "@/lib/legal";
import { AdminField, AdminTextarea, AdminButton, AdminError, AdminNotice } from "@/components/admin/AdminUI";

export function LegalPageForm({ page }: { page: LegalPage }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);

    const form = new FormData(event.currentTarget);
    const res = await fetch(`/api/admin/legal/${page.slug}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        titleEn: form.get("titleEn"),
        titleAr: form.get("titleAr"),
        bodyEn: form.get("bodyEn"),
        bodyAr: form.get("bodyAr"),
      }),
    });

    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(data?.error ?? "Something went wrong.");
      return;
    }

    setSaved(true);
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <AdminError message={error} />
      {saved && <AdminNotice message="Saved." />}
      <p className="font-body text-xs text-cloud/50">
        Last updated {new Date(page.updatedAt).toLocaleString()}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <AdminField label="Title (EN)" name="titleEn" required defaultValue={page.title.en} />
        <AdminField label="Title (AR)" name="titleAr" dir="rtl" required defaultValue={page.title.ar} />
      </div>
      <AdminTextarea label="Body (EN)" name="bodyEn" required rows={16} defaultValue={page.body.en} />
      <AdminTextarea label="Body (AR)" name="bodyAr" dir="rtl" required rows={16} defaultValue={page.body.ar} />
      <AdminButton type="submit" disabled={busy} className="self-start">
        Save
      </AdminButton>
    </form>
  );
}
