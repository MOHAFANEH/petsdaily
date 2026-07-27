"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function DeleteCategoryButton({ slug }: { slug: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const handleDelete = async () => {
    if (!confirm(`Delete category "${slug}"? Products referencing it must be moved or deleted first.`)) return;
    setBusy(true);
    const res = await fetch(`/api/admin/categories/${slug}`, { method: "DELETE" });
    setBusy(false);
    if (res.ok) {
      router.refresh();
    } else {
      const body = await res.json().catch(() => null);
      alert(body?.error ?? "Could not delete category.");
    }
  };

  return (
    <button
      type="button"
      disabled={busy}
      onClick={handleDelete}
      className="text-cloud/50 hover:text-coral-deep disabled:opacity-50"
      aria-label={`Delete ${slug}`}
    >
      ×
    </button>
  );
}
