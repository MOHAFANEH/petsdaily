"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Category, Product } from "@/lib/products";
import {
  AdminField,
  AdminSelect,
  AdminTextarea,
  AdminButton,
  AdminError,
} from "@/components/admin/AdminUI";

export function ProductForm({
  categories,
  product,
}: {
  categories: Category[];
  product?: Product;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? "");
  const [isActive, setIsActive] = useState(product?.isActive ?? true);

  const handleImageChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError(null);
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/admin/products/upload", { method: "POST", body: formData });
    setUploading(false);

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(data?.error ?? "Image upload failed.");
      return;
    }
    const data = await res.json();
    setImageUrl(data.url);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);

    const form = new FormData(event.currentTarget);
    const payload = {
      slug: form.get("slug"),
      nameEn: form.get("nameEn"),
      nameAr: form.get("nameAr"),
      descriptionEn: form.get("descriptionEn"),
      descriptionAr: form.get("descriptionAr"),
      price: form.get("price"),
      categorySlug: form.get("categorySlug"),
      sku: form.get("sku"),
      stock: form.get("stock"),
      lowStockThreshold: form.get("lowStockThreshold"),
      imageUrl,
      isActive,
    };

    const url = product ? `/api/admin/products/${product.id}` : "/api/admin/products";
    const method = product ? "PUT" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    setBusy(false);
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.error ?? "Something went wrong.");
      return;
    }

    router.push("/admin/products");
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <AdminError message={error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <AdminField label="Slug" name="slug" required defaultValue={product?.slug} />
        <AdminSelect label="Category" name="categorySlug" required defaultValue={product?.category}>
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.emoji} {category.name.en}
            </option>
          ))}
        </AdminSelect>
        <AdminField label="Name (EN)" name="nameEn" required defaultValue={product?.name.en} />
        <AdminField label="Name (AR)" name="nameAr" dir="rtl" required defaultValue={product?.name.ar} />
        <AdminField
          label="Price (JOD)"
          name="price"
          type="number"
          step="0.01"
          min="0"
          required
          defaultValue={product?.price}
        />
        <AdminField label="SKU" name="sku" defaultValue={product?.sku ?? ""} placeholder="PD-DOGFOOD-001" />
        <AdminField
          label="Stock"
          name="stock"
          type="number"
          min="0"
          step="1"
          required
          defaultValue={product?.stock ?? 0}
        />
        <AdminField
          label="Low-stock threshold"
          name="lowStockThreshold"
          type="number"
          min="0"
          step="1"
          required
          defaultValue={product?.lowStockThreshold ?? 5}
        />
      </div>
      <AdminTextarea label="Description (EN)" name="descriptionEn" required defaultValue={product?.description.en} />
      <AdminTextarea label="Description (AR)" name="descriptionAr" dir="rtl" required defaultValue={product?.description.ar} />

      <label className="flex flex-col gap-1.5">
        <span className="font-body text-sm font-medium text-cloud/80">Product image</span>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleImageChange}
          disabled={uploading}
          className="font-body text-sm text-cloud/70"
        />
      </label>
      {uploading && <p className="font-body text-xs text-cloud/60">Uploading…</p>}
      {imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- admin-only preview of an arbitrary uploaded Storage URL
        <img src={imageUrl} alt="" className="h-24 w-24 rounded-xl object-cover" />
      )}

      <label className="flex items-center gap-2 font-body text-sm text-cloud/80">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(event) => setIsActive(event.target.checked)}
        />
        Visible on storefront
      </label>

      <div className="flex gap-3">
        <AdminButton type="submit" disabled={busy || uploading}>
          {product ? "Save changes" : "Create product"}
        </AdminButton>
        <AdminButton type="button" variant="secondary" onClick={() => router.push("/admin/products")}>
          Cancel
        </AdminButton>
      </div>
    </form>
  );
}
