"use client";

import { useState } from "react";
import { AdminButton, AdminNotice } from "@/components/admin/AdminUI";

export function ReengageButton({
  userIds,
  reason,
  label,
}: {
  userIds: string[];
  reason: "abandoned_cart" | "no_order";
  label: string;
}) {
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ subject: string; body: string }[] | null>(null);

  const handleClick = async () => {
    setBusy(true);
    setPreview(null);
    const res = await fetch("/api/admin/reengage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userIds, reason }),
    });
    setBusy(false);
    if (res.ok) {
      const data = await res.json();
      setPreview(data.notifications);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <AdminButton type="button" variant="secondary" disabled={busy || userIds.length === 0} onClick={handleClick}>
        {label}
      </AdminButton>
      {preview && (
        <div className="flex flex-col gap-2">
          <AdminNotice message={`Logged ${preview.length} mock email(s) — see Notifications for the full feed.`} />
          {preview.slice(0, 1).map((email, index) => (
            <div key={index} className="rounded-lg border border-cloud/10 bg-ink/50 p-3 font-body text-xs text-cloud/70">
              <p className="font-semibold text-cloud">{email.subject}</p>
              <p className="mt-1 whitespace-pre-line">{email.body}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
