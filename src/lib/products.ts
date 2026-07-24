import "server-only";

export type CategorySlug = "dog-food" | "cat-food" | "accessories" | "grooming";

export interface Category {
  slug: CategorySlug;
  // key into dict.categories for the display name
  dictKey: "dogFood" | "catFood" | "accessories" | "grooming";
  emoji: string;
}

export const categories: Category[] = [
  { slug: "dog-food", dictKey: "dogFood", emoji: "🦴" },
  { slug: "cat-food", dictKey: "catFood", emoji: "🐟" },
  { slug: "accessories", dictKey: "accessories", emoji: "🦮" },
  { slug: "grooming", dictKey: "grooming", emoji: "🛁" },
];

export const isCategorySlug = (value: string): value is CategorySlug =>
  categories.some((category) => category.slug === value);

export function getCategory(slug: string): Category | undefined {
  return categories.find((category) => category.slug === slug);
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  price: number;
  category: CategorySlug;
  description: string;
}

export const products: Product[] = [
  {
    id: 1,
    slug: "salmon-rice-dog-kibble-12kg",
    name: "Salmon & Rice Dog Kibble 12kg",
    price: 28.5,
    category: "dog-food",
    description:
      "Grain-balanced kibble with real salmon as the first ingredient — gentle on sensitive stomachs, sized for medium and large breeds.",
  },
  {
    id: 2,
    slug: "puppy-starter-formula-3kg",
    name: "Puppy Starter Formula 3kg",
    price: 14.75,
    category: "dog-food",
    description:
      "Extra protein and DHA to support healthy growth in puppies up to 12 months old.",
  },
  {
    id: 3,
    slug: "senior-dog-joint-care-10kg",
    name: "Senior Dog Joint Care 10kg",
    price: 24.0,
    category: "dog-food",
    description:
      "Glucosamine and chondroitin added to support joint health in dogs aged 7 and up.",
  },
  {
    id: 4,
    slug: "grain-free-cat-pouches-12-pack",
    name: "Grain-Free Cat Pouches (12-pack)",
    price: 14.0,
    category: "cat-food",
    description:
      "Wet food pouches in gravy, made with real chicken and no grain fillers.",
  },
  {
    id: 5,
    slug: "indoor-cat-dry-food-4kg",
    name: "Indoor Cat Dry Food 4kg",
    price: 16.5,
    category: "cat-food",
    description:
      "Formulated for indoor cats with reduced calories and added hairball control.",
  },
  {
    id: 6,
    slug: "kitten-growth-formula-2kg",
    name: "Kitten Growth Formula 2kg",
    price: 11.25,
    category: "cat-food",
    description:
      "Small kibble size and extra calories to support kittens through their first year.",
  },
  {
    id: 7,
    slug: "reflective-walking-leash",
    name: "Reflective Walking Leash",
    price: 9.5,
    category: "accessories",
    description:
      "6ft nylon leash with reflective stitching for safe evening walks around Amman.",
  },
  {
    id: 8,
    slug: "adjustable-harness-medium",
    name: "Adjustable Harness (Medium)",
    price: 12.0,
    category: "accessories",
    description:
      "No-pull chest harness with padded straps, adjustable across 4 sizes.",
  },
  {
    id: 9,
    slug: "ceramic-food-bowl-set",
    name: "Ceramic Food & Water Bowl Set",
    price: 8.75,
    category: "accessories",
    description:
      "Dishwasher-safe ceramic bowl pair with a non-slip base.",
  },
  {
    id: 10,
    slug: "oatmeal-grooming-shampoo",
    name: "Oatmeal Grooming Shampoo",
    price: 7.25,
    category: "grooming",
    description:
      "Soap-free oatmeal formula that soothes dry, itchy skin on cats and dogs.",
  },
  {
    id: 11,
    slug: "slicker-brush-de-shedding",
    name: "Slicker Brush — De-shedding",
    price: 6.5,
    category: "grooming",
    description:
      "Fine wire bristles lift loose fur and undercoat without scratching skin.",
  },
  {
    id: 12,
    slug: "nail-clipper-with-guard",
    name: "Nail Clipper with Safety Guard",
    price: 5.0,
    category: "grooming",
    description:
      "Stainless steel clipper with a built-in guard to avoid cutting the quick.",
  },
];

export function getProductsByCategory(slug: CategorySlug): Product[] {
  return products.filter((product) => product.category === slug);
}

export function getProduct(slug: string): Product | undefined {
  return products.find((product) => product.slug === slug);
}
