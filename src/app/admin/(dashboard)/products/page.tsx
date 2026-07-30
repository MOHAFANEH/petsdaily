import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCategories, getProducts } from "@/lib/products";
import { AdminCard, AdminButton } from "@/components/admin/AdminUI";
import { DeleteProductButton } from "./DeleteProductButton";
import { DeleteCategoryButton } from "./DeleteCategoryButton";
import { ActiveToggle } from "./ActiveToggle";

export default async function AdminProductsPage() {
  const supabase = await createClient();
  const [categories, products] = await Promise.all([
    getCategories(supabase),
    getProducts(supabase, { includeInactive: true }),
  ]);

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="font-body text-2xl font-bold text-cloud">Products</h1>
        <Link href="/admin/products/new">
          <AdminButton type="button">Add product</AdminButton>
        </Link>
      </div>

      <AdminCard className="mt-6">
        <h2 className="font-body text-lg font-semibold text-cloud">Categories</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {categories.map((category) => (
            <li
              key={category.slug}
              className="flex items-center gap-2 rounded-full border border-cloud/20 px-3 py-1.5 font-body text-sm text-cloud"
            >
              <span>
                {category.emoji} {category.name.en} ({category.slug})
              </span>
              <DeleteCategoryButton slug={category.slug} />
            </li>
          ))}
        </ul>
        <form action={addCategoryAction} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-sm font-medium text-cloud/80">Slug</span>
            <input name="slug" required className="rounded-xl border border-cloud/20 bg-ink px-3 py-2 font-body text-sm text-cloud" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-sm font-medium text-cloud/80">Name (EN)</span>
            <input name="nameEn" required className="rounded-xl border border-cloud/20 bg-ink px-3 py-2 font-body text-sm text-cloud" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-sm font-medium text-cloud/80">Name (AR)</span>
            <input name="nameAr" required dir="rtl" className="rounded-xl border border-cloud/20 bg-ink px-3 py-2 font-body text-sm text-cloud" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-body text-sm font-medium text-cloud/80">Emoji</span>
            <input name="emoji" required className="w-16 rounded-xl border border-cloud/20 bg-ink px-3 py-2 font-body text-sm text-cloud" />
          </label>
          <AdminButton type="submit" variant="secondary">Add category</AdminButton>
        </form>
      </AdminCard>

      <AdminCard className="mt-6">
        <div className="overflow-x-auto">
        <table className="w-full border-collapse font-body text-sm text-cloud">
          <thead>
            <tr className="border-b border-cloud/10 text-start text-cloud/60">
              <th className="py-2 text-start">Image</th>
              <th className="py-2 text-start">Name</th>
              <th className="py-2 text-start">SKU</th>
              <th className="py-2 text-start">Category</th>
              <th className="py-2 text-start">Price</th>
              <th className="py-2 text-start">Stock</th>
              <th className="py-2 text-start">Status</th>
              <th className="py-2 text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => {
              const isLowStock = product.stock > 0 && product.stock <= product.lowStockThreshold;
              const isSoldOut = product.stock <= 0;
              return (
                <tr key={product.id} className="border-b border-cloud/5">
                  <td className="py-2">
                    {product.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- admin list thumbnail of a Storage-hosted URL
                      <img src={product.imageUrl} alt="" className="h-10 w-10 rounded-lg object-cover" />
                    ) : (
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-cloud/10 text-lg" aria-hidden="true">
                        🐾
                      </span>
                    )}
                  </td>
                  <td className="py-2">{product.name.en}</td>
                  <td className="py-2 text-cloud/60">{product.sku || "—"}</td>
                  <td className="py-2">{product.category}</td>
                  <td className="py-2">
                    {product.discountPrice !== null ? (
                      <>
                        <span className="text-cloud/50 line-through">{product.price.toFixed(2)}</span>{" "}
                        <span className="font-semibold text-coral-deep">
                          {product.discountPrice.toFixed(2)} JOD
                        </span>
                      </>
                    ) : (
                      `${product.price.toFixed(2)} JOD`
                    )}
                  </td>
                  <td className="py-2">
                    {product.stock}
                    {isSoldOut && (
                      <span className="ms-2 rounded-full bg-coral-deep/20 px-2 py-0.5 text-xs font-semibold text-coral-deep">
                        Sold out
                      </span>
                    )}
                    {!isSoldOut && isLowStock && (
                      <span className="ms-2 rounded-full bg-marigold/20 px-2 py-0.5 text-xs font-semibold text-marigold">
                        Low stock
                      </span>
                    )}
                  </td>
                  <td className="py-2">
                    <ActiveToggle id={product.id} isActive={product.isActive} />
                  </td>
                  <td className="py-2 text-end">
                    <div className="flex justify-end gap-2">
                      <Link
                        href={`/admin/products/${product.id}/edit`}
                        className="rounded-full border border-cloud/20 px-3 py-1.5 text-xs font-semibold text-cloud hover:bg-cloud/10"
                      >
                        Edit
                      </Link>
                      <DeleteProductButton id={product.id} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      </AdminCard>
    </div>
  );
}

async function addCategoryAction(formData: FormData) {
  "use server";
  const { requireAdmin } = await import("@/lib/admin/require-admin");
  const { revalidatePath } = await import("next/cache");

  const guard = await requireAdmin();
  if (guard.error) return;

  await guard.supabase.from("categories").insert({
    slug: formData.get("slug"),
    name_en: formData.get("nameEn"),
    name_ar: formData.get("nameAr"),
    emoji: formData.get("emoji"),
    sort_order: 0,
  });

  revalidatePath("/admin/products");
}
