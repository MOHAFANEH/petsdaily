"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminField, AdminButton, AdminError, AdminNotice } from "@/components/admin/AdminUI";

export function AddAdminForm() {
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
    const res = await fetch("/api/admin/admins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: form.get("email"),
        password: form.get("password"),
      }),
    });

    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(data?.error ?? "Something went wrong.");
      return;
    }

    setSaved(true);
    event.currentTarget.reset();
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
      <AdminError message={error} />
      {saved && <AdminNotice message="Admin user created." />}
      <AdminField label="Email" name="email" type="email" required />
      <AdminField label="Temporary password" name="password" type="password" minLength={8} required />
      <AdminButton type="submit" disabled={busy}>
        Add admin
      </AdminButton>
    </form>
  );
}
