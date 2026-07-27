"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SiteSettings } from "@/lib/site-settings";
import { AdminField, AdminButton, AdminError, AdminNotice } from "@/components/admin/AdminUI";

export function SettingsForm({ settings }: { settings: SiteSettings }) {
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
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        socialInstagramUrl: form.get("socialInstagramUrl"),
        socialFacebookUrl: form.get("socialFacebookUrl"),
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
    <form onSubmit={handleSubmit} className="flex max-w-lg flex-col gap-4">
      <AdminError message={error} />
      {saved && <AdminNotice message="Saved. The storefront footer now reflects these links." />}
      <AdminField
        label="Instagram URL"
        name="socialInstagramUrl"
        type="url"
        required
        defaultValue={settings.socialInstagramUrl}
      />
      <AdminField
        label="Facebook URL"
        name="socialFacebookUrl"
        type="url"
        required
        defaultValue={settings.socialFacebookUrl}
      />
      <AdminButton type="submit" disabled={busy} className="self-start">
        Save
      </AdminButton>
    </form>
  );
}
