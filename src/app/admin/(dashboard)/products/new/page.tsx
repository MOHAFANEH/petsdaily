import { createClient } from "@/lib/supabase/server";
import { getCategories } from "@/lib/products";
import { ProductForm } from "../ProductForm";

export default async function NewProductPage() {
  const supabase = await createClient();
  const categories = await getCategories(supabase);

  return (
    <div>
      <h1 className="font-body text-2xl font-bold text-cloud">Add product</h1>
      <div className="mt-6 max-w-2xl">
        <ProductForm categories={categories} />
      </div>
    </div>
  );
}
