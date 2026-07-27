"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Category, Product } from "@/lib/products";
import { AdminField, AdminSelect, AdminTextarea, AdminButton, AdminError } from "@/components/admin/AdminUI";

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
      </div>
      <AdminTextarea label="Description (EN)" name="descriptionEn" required defaultValue={product?.description.en} />
      <AdminTextarea label="Description (AR)" name="descriptionAr" dir="rtl" required defaultValue={product?.description.ar} />
      <div className="flex gap-3">
        <AdminButton type="submit" disabled={busy}>
          {product ? "Save changes" : "Create product"}
        </AdminButton>
        <AdminButton type="button" variant="secondary" onClick={() => router.push("/admin/products")}>
          Cancel
        </AdminButton>
      </div>
    </form>
  );
}
