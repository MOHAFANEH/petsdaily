"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  type OrderStatus,
} from "@/lib/orders";
import {
  AdminButton,
  AdminError,
  AdminNotice,
  AdminSelect,
  AdminTextarea,
} from "@/components/admin/AdminUI";

export function OrderControls({
  orderId,
  status,
  adminNote,
}: {
  orderId: string;
  status: string;
  adminNote: string | null;
}) {
  const router = useRouter();
  const [selectedStatus, setSelectedStatus] = useState(status);
  const [cancellationReason, setCancellationReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);

    const form = new FormData(event.currentTarget);
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: form.get("status"),
        adminNote: form.get("adminNote"),
        cancellationReason: form.get("cancellationReason"),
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

  // A legacy row could hold a status outside the lifecycle; keep it selectable
  // so saving the note doesn't silently rewrite it.
  const known = (ORDER_STATUSES as readonly string[]).includes(status);
  const isCancelling = selectedStatus === "cancelled" && status !== "cancelled";

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <AdminError message={error} />
      {saved && <AdminNotice message="Saved." />}
      <AdminSelect
        label="Status"
        name="status"
        value={selectedStatus}
        onChange={(event) => setSelectedStatus(event.target.value)}
      >
        {!known && <option value={status}>{status} (legacy)</option>}
        {ORDER_STATUSES.map((value) => (
          <option key={value} value={value}>
            {ORDER_STATUS_LABELS[value as OrderStatus]}
          </option>
        ))}
      </AdminSelect>
      {isCancelling && (
        <AdminTextarea
          label="Cancellation reason (required)"
          name="cancellationReason"
          rows={2}
          required
          placeholder="e.g. out of stock, customer requested"
          value={cancellationReason}
          onChange={(event) => setCancellationReason(event.target.value)}
        />
      )}
      <AdminTextarea
        label="Internal note"
        name="adminNote"
        rows={4}
        placeholder="e.g. customer requested evening delivery"
        defaultValue={adminNote ?? ""}
      />
      <AdminButton type="submit" disabled={busy} className="self-start">
        Save
      </AdminButton>
    </form>
  );
}
