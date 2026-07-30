"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CouponRow } from "@/lib/coupons";
import {
  AdminField,
  AdminSelect,
  AdminButton,
  AdminError,
} from "@/components/admin/AdminUI";

export function CouponForm({ coupon, onDone }: { coupon?: CouponRow; onDone: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [isActive, setIsActive] = useState(coupon?.is_active ?? true);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);

    const form = new FormData(event.currentTarget);
    const payload = {
      code: form.get("code"),
      discountType: form.get("discountType"),
      discountValue: form.get("discountValue"),
      expiresAt: form.get("expiresAt") || null,
      usageLimit: form.get("usageLimit") || null,
      isActive,
    };

    const url = coupon ? `/api/admin/coupons/${coupon.id}` : "/api/admin/coupons";
    const method = coupon ? "PUT" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(data?.error ?? "Something went wrong.");
      return;
    }

    router.refresh();
    onDone();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
      <AdminError message={error} />
      <AdminField label="Code" name="code" required defaultValue={coupon?.code} />
      <AdminSelect label="Type" name="discountType" defaultValue={coupon?.discount_type ?? "percentage"}>
        <option value="percentage">Percentage</option>
        <option value="fixed">Fixed (JOD)</option>
      </AdminSelect>
      <AdminField
        label="Value"
        name="discountValue"
        type="number"
        step="0.01"
        min="0"
        required
        defaultValue={coupon?.discount_value}
       
      />
      <AdminField
        label="Expires"
        name="expiresAt"
        type="date"
        defaultValue={coupon?.expires_at ? coupon.expires_at.slice(0, 10) : ""}
      />
      <AdminField
        label="Usage limit"
        name="usageLimit"
        type="number"
        min="1"
        step="1"
        placeholder="Unlimited"
        defaultValue={coupon?.usage_limit ?? ""}
       
      />
      <label className="flex items-center gap-2 pb-2.5 font-body text-sm text-cloud/80">
        <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
        Active
      </label>
      <AdminButton type="submit" disabled={busy}>
        {coupon ? "Save" : "Create coupon"}
      </AdminButton>
      {coupon && (
        <AdminButton type="button" variant="secondary" onClick={onDone}>
          Cancel
        </AdminButton>
      )}
    </form>
  );
}
