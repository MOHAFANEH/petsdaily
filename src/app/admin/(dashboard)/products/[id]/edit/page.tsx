import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCategories, getProducts } from "@/lib/products";
import { ProductForm } from "../../ProductForm";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const [categories, products] = await Promise.all([
    getCategories(supabase),
    getProducts(supabase, { includeInactive: true }),
  ]);
  const product = products.find((item) => item.id === id);

  if (!product) notFound();

  return (
    <div>
      <h1 className="font-body text-2xl font-bold text-cloud">Edit product</h1>
      <div className="mt-6 max-w-2xl">
        <ProductForm categories={categories} product={product} />
      </div>
    </div>
  );
}
