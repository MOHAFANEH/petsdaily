"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Dictionary } from "@/lib/i18n";

export function CancelOrderButton({
  orderId,
  createdAt,
  windowMinutes,
  dict,
}: {
  orderId: string;
  createdAt: string;
  windowMinutes: number;
  dict: Dictionary;
}) {
  const router = useRouter();
  const t = dict.orders;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [minutesLeft, setMinutesLeft] = useState<number | null>(null);

  useEffect(() => {
    const deadline = new Date(createdAt).getTime() + windowMinutes * 60_000;
    const tick = () => setMinutesLeft(Math.ceil((deadline - Date.now()) / 60_000));
    tick();
    const interval = window.setInterval(tick, 15_000);
    return () => window.clearInterval(interval);
  }, [createdAt, windowMinutes]);

  if (minutesLeft === null || minutesLeft <= 0) return null;

  const handleCancel = async () => {
    if (!window.confirm(t.cancelConfirm)) return;
    setBusy(true);
    setError(null);

    const res = await fetch(`/api/orders/${orderId}/cancel`, { method: "POST" });
    setBusy(false);

    if (!res.ok) {
      setError(t.cancelError);
      return;
    }
    router.refresh();
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={handleCancel}
        className="rounded-full border border-coral-deep px-4 py-1.5 font-body text-xs font-semibold text-coral-deep transition-colors hover:bg-coral-deep/10 disabled:opacity-50"
      >
        {t.cancelButton}
      </button>
      <span className="font-body text-xs text-ink/50">
        {t.cancelWindowMinutes.replace("{minutes}", String(minutesLeft))}
      </span>
      {error && <span className="font-body text-xs text-coral-deep">{error}</span>}
    </div>
  );
}
