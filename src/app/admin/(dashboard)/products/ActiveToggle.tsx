"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ActiveToggle({ id, isActive }: { id: string; isActive: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const handleToggle = async () => {
    setBusy(true);
    const res = await fetch(`/api/admin/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !isActive }),
    });
    setBusy(false);
    if (res.ok) router.refresh();
  };

  return (
    <button
      type="button"
      disabled={busy}
      onClick={handleToggle}
      className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50 ${
        isActive ? "bg-marigold/20 text-marigold" : "bg-cloud/10 text-cloud/60"
      }`}
    >
      {isActive ? "Visible" : "Hidden"}
    </button>
  );
}
