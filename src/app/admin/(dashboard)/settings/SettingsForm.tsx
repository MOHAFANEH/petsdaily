"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SiteSettings } from "@/lib/site-settings";
import {
  AdminField,
  AdminSelect,
  AdminButton,
  AdminError,
  AdminNotice,
} from "@/components/admin/AdminUI";

export function SettingsForm({ settings }: { settings: SiteSettings }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deliveryMode, setDeliveryMode] = useState(settings.deliveryMode);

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
        socialWhatsappNumber: form.get("socialWhatsappNumber"),
        deliveryMode: form.get("deliveryMode"),
        deliveryThreshold: form.get("deliveryThreshold"),
        deliveryFlatFee: form.get("deliveryFlatFee"),
        orderCancellationWindowMinutes: form.get("orderCancellationWindowMinutes"),
        aiChatEnabled: form.get("aiChatEnabled") === "on",
        aiChatDailyCap: form.get("aiChatDailyCap"),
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
      {saved && <AdminNotice message="Saved." />}

      <h2 className="font-body text-sm font-semibold uppercase tracking-wide text-cloud/50">
        Social links
      </h2>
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
      <AdminField
        label="WhatsApp number (e.g. 0791234567, leave blank to hide)"
        name="socialWhatsappNumber"
        type="tel"
        defaultValue={settings.socialWhatsappNumber ? `0${settings.socialWhatsappNumber.slice(3)}` : ""}
      />

      <h2 className="mt-4 font-body text-sm font-semibold uppercase tracking-wide text-cloud/50">
        Delivery
      </h2>
      <AdminSelect
        label="Delivery mode"
        name="deliveryMode"
        value={deliveryMode}
        onChange={(event) => setDeliveryMode(event.target.value as typeof deliveryMode)}
      >
        <option value="always_free">Always free</option>
        <option value="free_above_threshold">Free above a threshold</option>
        <option value="flat_fee">Flat fee always</option>
      </AdminSelect>
      {deliveryMode === "free_above_threshold" && (
        <AdminField
          label="Free-delivery threshold (JOD)"
          name="deliveryThreshold"
          type="number"
          step="0.01"
          min="0"
          required
          defaultValue={settings.deliveryThreshold}
        />
      )}
      {deliveryMode !== "always_free" && (
        <AdminField
          label={
            deliveryMode === "flat_fee"
              ? "Delivery fee (JOD)"
              : "Delivery fee below threshold (JOD)"
          }
          name="deliveryFlatFee"
          type="number"
          step="0.01"
          min="0"
          required
          defaultValue={settings.deliveryFlatFee}
        />
      )}
      {deliveryMode === "always_free" && (
        // No visible fee field in this mode — still submit the last known
        // value so the API's required-field check doesn't reject the save.
        <input type="hidden" name="deliveryFlatFee" value={settings.deliveryFlatFee} />
      )}
      {deliveryMode !== "free_above_threshold" && (
        <input type="hidden" name="deliveryThreshold" value={settings.deliveryThreshold} />
      )}

      <h2 className="mt-4 font-body text-sm font-semibold uppercase tracking-wide text-cloud/50">
        Order cancellation
      </h2>
      <AdminField
        label="Customer self-cancellation window (minutes)"
        name="orderCancellationWindowMinutes"
        type="number"
        step="1"
        min="0"
        required
        defaultValue={settings.orderCancellationWindowMinutes}
      />

      <h2 className="mt-4 font-body text-sm font-semibold uppercase tracking-wide text-cloud/50">
        AI chat assistant
      </h2>
      <label className="flex items-center gap-3 font-body text-sm text-cloud/80">
        <input
          type="checkbox"
          name="aiChatEnabled"
          defaultChecked={settings.aiChatEnabled}
          className="size-4 accent-marigold"
        />
        Assistant enabled on the storefront
      </label>
      <AdminField
        label="Daily message cap (customer messages per day, whole store)"
        name="aiChatDailyCap"
        type="number"
        step="1"
        min="0"
        required
        defaultValue={settings.aiChatDailyCap}
      />

      <AdminButton type="submit" disabled={busy} className="mt-2 self-start">
        Save
      </AdminButton>
    </form>
  );
}
