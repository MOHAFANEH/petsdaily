"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CouponRow } from "@/lib/coupons";
import { AdminButton } from "@/components/admin/AdminUI";
import { CouponForm } from "./CouponForm";

const ELIGIBILITY_LABELS: Record<CouponRow["eligibility"], string> = {
  anyone: "Anyone",
  first_order: "First order only",
  inactive: "Inactive customers",
};

export function CouponsList({ coupons }: { coupons: CouponRow[] }) {
  const router = useRouter();
  const [showNew, setShowNew] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this coupon? This cannot be undone.")) return;
    setBusyId(id);
    const res = await fetch(`/api/admin/coupons/${id}`, { method: "DELETE" });
    setBusyId(null);
    if (res.ok) router.refresh();
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="font-body text-lg font-semibold text-cloud">Coupons</h2>
        {!showNew && (
          <AdminButton type="button" onClick={() => setShowNew(true)}>
            Add coupon
          </AdminButton>
        )}
      </div>

      {showNew && (
        <div className="mt-4 border-b border-cloud/10 pb-4">
          <CouponForm onDone={() => setShowNew(false)} />
        </div>
      )}

      <table className="mt-4 w-full border-collapse font-body text-sm text-cloud">
        <thead>
          <tr className="border-b border-cloud/10 text-cloud/60">
            <th className="py-2 text-start">Code</th>
            <th className="py-2 text-start">Discount</th>
            <th className="py-2 text-start">Expires</th>
            <th className="py-2 text-start">Redemptions</th>
            <th className="py-2 text-start">Eligibility</th>
            <th className="py-2 text-start">Status</th>
            <th className="py-2 text-end">Actions</th>
          </tr>
        </thead>
        <tbody>
          {coupons.map((coupon) =>
            editingId === coupon.id ? (
              <tr key={coupon.id}>
                <td colSpan={7} className="py-3">
                  <CouponForm coupon={coupon} onDone={() => setEditingId(null)} />
                </td>
              </tr>
            ) : (
              <tr key={coupon.id} className="border-b border-cloud/5">
                <td className="py-2 font-mono">{coupon.code}</td>
                <td className="py-2">
                  {coupon.discount_type === "percentage"
                    ? `${coupon.discount_value}%`
                    : `${Number(coupon.discount_value).toFixed(2)} JOD`}
                </td>
                <td className="py-2">
                  {coupon.expires_at ? new Date(coupon.expires_at).toLocaleDateString() : "—"}
                </td>
                <td className="py-2">
                  {coupon.redemption_count}
                  {coupon.usage_limit !== null ? ` / ${coupon.usage_limit}` : " / ∞"}
                </td>
                <td className="py-2">
                  {ELIGIBILITY_LABELS[coupon.eligibility]}
                  {coupon.eligibility === "inactive" && coupon.inactive_days
                    ? ` (${coupon.inactive_days}d)`
                    : ""}
                </td>
                <td className="py-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      coupon.is_active ? "bg-marigold/20 text-marigold" : "bg-cloud/10 text-cloud/60"
                    }`}
                  >
                    {coupon.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="py-2 text-end">
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(coupon.id)}
                      className="rounded-full border border-cloud/20 px-3 py-1.5 text-xs font-semibold text-cloud hover:bg-cloud/10"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busyId === coupon.id}
                      onClick={() => handleDelete(coupon.id)}
                      className="rounded-full bg-coral-deep px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            )
          )}
          {coupons.length === 0 && !showNew && (
            <tr>
              <td colSpan={7} className="py-3 text-cloud/60">
                No coupons yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
