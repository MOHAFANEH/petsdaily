// Supabase-backed catalog (Phase 5) — the admin panel's product/category
// CRUD writes to these same tables (via /api/admin/* using the service-role
// client), so there is exactly one source of truth for what the storefront
// shows. See supabase/schema.sql for the `categories`/`products` tables.
//
// No "server-only" guard: read from server components (listing/detail
// pages) AND client components (cart.tsx joins cart lines against product
// data). The two fetchers below (getProducts/getCategories) work in both —
// they just need a SupabaseClient passed in, browser or server.

import type { SupabaseClient } from "@supabase/supabase-js";

export interface LocalizedText {
  en: string;
  ar: string;
}

export type CategorySlug = string;

export interface Category {
  slug: CategorySlug;
  name: LocalizedText;
  emoji: string;
  sortOrder: number;
}

export interface Product {
  id: string;
  slug: string;
  name: LocalizedText;
  price: number;
  // Optional sale price — null means no discount. Always strictly lower
  // than `price` when set (enforced in the admin API and by a DB check
  // constraint); see effectivePrice()/hasDiscount() for how call sites
  // should use it rather than reaching into this field directly.
  discountPrice: number | null;
  category: CategorySlug;
  description: LocalizedText;
  sku: string | null;
  stock: number;
  lowStockThreshold: number;
  imageUrl: string | null;
  isActive: boolean;
}

interface CategoryRow {
  slug: string;
  name_en: string;
  name_ar: string;
  emoji: string;
  sort_order: number;
}

interface ProductRow {
  id: string;
  slug: string;
  name_en: string;
  name_ar: string;
  description_en: string;
  description_ar: string;
  price: number;
  discount_price: number | null;
  category_slug: string;
  sku: string | null;
  stock: number;
  low_stock_threshold: number;
  image_url: string | null;
  is_active: boolean;
}

function mapCategory(row: CategoryRow): Category {
  return {
    slug: row.slug,
    name: { en: row.name_en, ar: row.name_ar },
    emoji: row.emoji,
    sortOrder: row.sort_order,
  };
}

function mapProduct(row: ProductRow): Product {
  return {
    id: row.id,
    slug: row.slug,
    name: { en: row.name_en, ar: row.name_ar },
    price: Number(row.price),
    discountPrice: row.discount_price === null ? null : Number(row.discount_price),
    category: row.category_slug,
    description: { en: row.description_en, ar: row.description_ar },
    sku: row.sku,
    stock: row.stock,
    lowStockThreshold: row.low_stock_threshold,
    imageUrl: row.image_url,
    isActive: row.is_active,
  };
}

export async function getCategories(supabase: SupabaseClient): Promise<Category[]> {
  const { data, error } = await supabase
    .from("categories")
    .select("slug, name_en, name_ar, emoji, sort_order")
    .order("sort_order", { ascending: true });

  if (error || !data) return [];
  return data.map(mapCategory);
}

const PRODUCT_COLUMNS =
  "id, slug, name_en, name_ar, description_en, description_ar, price, discount_price, category_slug, sku, stock, low_stock_threshold, image_url, is_active";

// Storefront pages call this with no args and only ever see active
// products. The admin panel passes includeInactive so hidden products still
// show up in product management (delisting isn't deleting).
export async function getProducts(
  supabase: SupabaseClient,
  { includeInactive = false }: { includeInactive?: boolean } = {}
): Promise<Product[]> {
  let query = supabase.from("products").select(PRODUCT_COLUMNS).order("created_at", { ascending: true });
  if (!includeInactive) query = query.eq("is_active", true);

  const { data, error } = await query;
  if (error || !data) return [];
  return data.map(mapProduct);
}

// Pure, synchronous helpers over an already-fetched list — used by
// components that receive `products`/`categories` as props (server pages
// fetch once, then pass down) rather than fetching themselves.

export function isCategorySlug(categories: Category[], value: string): boolean {
  return categories.some((category) => category.slug === value);
}

export function getCategory(
  categories: Category[],
  slug: string
): Category | undefined {
  return categories.find((category) => category.slug === slug);
}

export function getProductsByCategory(products: Product[], slug: CategorySlug): Product[] {
  return products.filter((product) => product.category === slug);
}

export function getProduct(products: Product[], slug: string): Product | undefined {
  return products.find((product) => product.slug === slug);
}

// Matches against both locales' name/description regardless of which
// locale the storefront is currently rendered in — a customer searching in
// English should still find "طعام" if they happen to type an Arabic word,
// and vice versa, since product names in this catalog aren't translations
// of unrelated concepts.
export function filterProductsByQuery(products: Product[], query: string): Product[] {
  const q = query.trim().toLowerCase();
  if (!q) return products;
  return products.filter((product) =>
    [product.name.en, product.name.ar, product.description.en, product.description.ar].some((text) =>
      text.toLowerCase().includes(q)
    )
  );
}

// The price actually charged. Every cart/checkout/total calculation must
// go through this — never read `product.price` directly for money math —
// so a discount can never silently get missed in one spot while applied in
// another. hasDiscount() is for display only (whether to render the
// strikethrough), not for pricing logic.
export function effectivePrice(product: Pick<Product, "price" | "discountPrice">): number {
  return product.discountPrice ?? product.price;
}

export function hasDiscount(product: Pick<Product, "price" | "discountPrice">): boolean {
  return product.discountPrice !== null && product.discountPrice < product.price;
}

// "You might also like" on the product detail page. `products` is already
// active-only + this-locale-agnostic (storefront callers never pass
// includeInactive), so no active/hidden filtering needed here — just
// exclude the current product and anything sold out, prefer the same
// category, and top up from other categories if that category is thin.
export function getRelatedProducts(
  products: Product[],
  current: Product,
  limit = 4
): Product[] {
  const inStock = products.filter((product) => product.id !== current.id && product.stock > 0);
  const sameCategory = inStock.filter((product) => product.category === current.category);
  const others = inStock.filter((product) => product.category !== current.category);
  return [...sameCategory, ...others].slice(0, limit);
}
