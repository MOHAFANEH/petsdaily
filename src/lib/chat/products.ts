import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCategories, getProducts, type Product } from "@/lib/products";
import type { ChatProduct } from "@/lib/chat/shared";

// The assistant's only window onto the catalog. Both functions read the
// live products table and only ever return active, in-stock items, so the
// model can't recommend (or render a card for) something hidden, sold out
// or invented — anything it names that isn't returned here is dropped.

function toChatProduct(product: Product): ChatProduct {
  return {
    slug: product.slug,
    name: product.name,
    price: product.price,
    discountPrice: product.discountPrice,
    imageUrl: product.imageUrl,
  };
}

async function sellableProducts(supabase: SupabaseClient): Promise<Product[]> {
  const products = await getProducts(supabase); // active only
  return products.filter((product) => product.stock > 0);
}

export interface ProductSearchResult {
  slug: string;
  name_en: string;
  name_ar: string;
  category: string;
  price_jod: number;
  sale_price_jod: number | null;
  description_en: string;
}

// Keyword search across both locales' names/descriptions plus category
// names. Each word scores independently, so "grain free cat food" still
// finds "Cat Food — Grain Free Salmon". An empty or unmatched query falls
// back to the category filter alone (or nothing), never to made-up data.
export async function searchProductsForChat(
  supabase: SupabaseClient,
  query: string,
  category: string | null,
  limit = 8
): Promise<{ results: ProductSearchResult[]; categories: string[] }> {
  const [products, categories] = await Promise.all([
    sellableProducts(supabase),
    getCategories(supabase),
  ]);
  const categoryNames = new Map(
    categories.map((c) => [c.slug, `${c.name.en} ${c.name.ar} ${c.slug}`.toLowerCase()])
  );

  const pool = category ? products.filter((p) => p.category === category) : products;
  const words = query
    .toLowerCase()
    .split(/[\s,.;:!?()"'/-]+/)
    .filter((word) => word.length >= 2);

  const scored = pool
    .map((product) => {
      const haystack = [
        product.name.en,
        product.name.ar,
        product.description.en,
        product.description.ar,
        categoryNames.get(product.category) ?? "",
      ]
        .join(" ")
        .toLowerCase();
      const score = words.reduce((total, word) => total + (haystack.includes(word) ? 1 : 0), 0);
      return { product, score };
    })
    .filter(({ score }) => words.length === 0 || score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return {
    categories: categories.map((c) => c.slug),
    results: scored.map(({ product }) => ({
      slug: product.slug,
      name_en: product.name.en,
      name_ar: product.name.ar,
      category: product.category,
      price_jod: product.price,
      sale_price_jod: product.discountPrice,
      description_en: product.description.en.slice(0, 300),
    })),
  };
}

// Resolves slugs (from the model's recommend_products call, or stored on a
// past message) to cards. Unknown, inactive and sold-out slugs are silently
// dropped; order follows the input; duplicates collapse.
export async function productsForSlugs(
  supabase: SupabaseClient,
  slugs: string[]
): Promise<ChatProduct[]> {
  if (slugs.length === 0) return [];
  const bySlug = new Map((await sellableProducts(supabase)).map((p) => [p.slug, p]));
  const seen = new Set<string>();
  const cards: ChatProduct[] = [];
  for (const slug of slugs) {
    const product = bySlug.get(slug);
    if (!product || seen.has(slug)) continue;
    seen.add(slug);
    cards.push(toChatProduct(product));
  }
  return cards;
}
