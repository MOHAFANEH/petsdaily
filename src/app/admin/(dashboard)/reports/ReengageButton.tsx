"use client";

import { useState } from "react";
import { AdminButton, AdminNotice, AdminSelect } from "@/components/admin/AdminUI";

export function ReengageButton({
  userIds,
  reason,
  label,
  couponCodes,
}: {
  userIds: string[];
  reason: "abandoned_cart" | "no_order";
  label: string;
  // Only meaningful for "abandoned_cart" — lets the admin attach an active
  // coupon code to the mock email. There's no reliable checkout-time signal
  // for "still has this in their cart", so unlike first-order/inactive
  // eligibility (enforced automatically in src/lib/coupons.ts), this is
  // just outreach: whatever coupon they pick still has to pass its own
  // eligibility rule when the customer actually tries to redeem it.
  couponCodes?: string[];
}) {
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ subject: string; body: string }[] | null>(null);
  const [couponCode, setCouponCode] = useState("");

  const handleClick = async () => {
    setBusy(true);
    setPreview(null);
    const res = await fetch("/api/admin/reengage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userIds, reason, couponCode: couponCode || null }),
    });
    setBusy(false);
    if (res.ok) {
      const data = await res.json();
      setPreview(data.notifications);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {couponCodes && couponCodes.length > 0 && (
        <AdminSelect
          label="Include coupon code (optional)"
          value={couponCode}
          onChange={(e) => setCouponCode(e.target.value)}
        >
          <option value="">None</option>
          {couponCodes.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </AdminSelect>
      )}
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
