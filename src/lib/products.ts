// No "server-only" guard: this mock catalog is read from both server
// components (listing/detail pages) and the client-side cart, which joins
// cart line items against product data for prices/names. Swap for real
// Supabase queries in Phase 4 without changing these call sites.

export interface LocalizedText {
  en: string;
  ar: string;
}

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
  name: LocalizedText;
  price: number;
  category: CategorySlug;
  description: LocalizedText;
}

export const products: Product[] = [
  {
    id: 1,
    slug: "salmon-rice-dog-kibble-12kg",
    name: { en: "Salmon & Rice Dog Kibble 12kg", ar: "طعام كلاب بالسلمون والأرز 12 كغم" },
    price: 28.5,
    category: "dog-food",
    description: {
      en: "Grain-balanced kibble with real salmon as the first ingredient — gentle on sensitive stomachs, sized for medium and large breeds.",
      ar: "طعام جاف متوازن الحبوب مع السلمون الحقيقي كمكوّن أساسي — لطيف على المعدة الحساسة، ومناسب للسلالات المتوسطة والكبيرة.",
    },
  },
  {
    id: 2,
    slug: "puppy-starter-formula-3kg",
    name: { en: "Puppy Starter Formula 3kg", ar: "طعام تأسيسي للجراء 3 كغم" },
    price: 14.75,
    category: "dog-food",
    description: {
      en: "Extra protein and DHA to support healthy growth in puppies up to 12 months old.",
      ar: "بروتين إضافي وحمض DHA لدعم النمو الصحي للجراء حتى عمر 12 شهراً.",
    },
  },
  {
    id: 3,
    slug: "senior-dog-joint-care-10kg",
    name: { en: "Senior Dog Joint Care 10kg", ar: "طعام العناية بالمفاصل للكلاب الكبيرة بالسن 10 كغم" },
    price: 24.0,
    category: "dog-food",
    description: {
      en: "Glucosamine and chondroitin added to support joint health in dogs aged 7 and up.",
      ar: "يحتوي على الغلوكوزامين والكوندرويتين لدعم صحة المفاصل لدى الكلاب من عمر 7 سنوات فما فوق.",
    },
  },
  {
    id: 4,
    slug: "grain-free-cat-pouches-12-pack",
    name: { en: "Grain-Free Cat Pouches (12-pack)", ar: "أكياس طعام قطط خالية من الحبوب (عبوة 12)" },
    price: 14.0,
    category: "cat-food",
    description: {
      en: "Wet food pouches in gravy, made with real chicken and no grain fillers.",
      ar: "أكياس طعام رطب بصلصة، محضّرة من الدجاج الحقيقي وبدون حشوات حبوب.",
    },
  },
  {
    id: 5,
    slug: "indoor-cat-dry-food-4kg",
    name: { en: "Indoor Cat Dry Food 4kg", ar: "طعام جاف للقطط المنزلية 4 كغم" },
    price: 16.5,
    category: "cat-food",
    description: {
      en: "Formulated for indoor cats with reduced calories and added hairball control.",
      ar: "مخصص للقطط التي تعيش داخل المنزل، بسعرات حرارية أقل ومعالجة إضافية لتكتلات الشعر.",
    },
  },
  {
    id: 6,
    slug: "kitten-growth-formula-2kg",
    name: { en: "Kitten Growth Formula 2kg", ar: "طعام نمو للقطط الصغيرة 2 كغم" },
    price: 11.25,
    category: "cat-food",
    description: {
      en: "Small kibble size and extra calories to support kittens through their first year.",
      ar: "حبيبات صغيرة الحجم وسعرات حرارية إضافية لدعم نمو القطط خلال عامها الأول.",
    },
  },
  {
    id: 7,
    slug: "reflective-walking-leash",
    name: { en: "Reflective Walking Leash", ar: "طوق مشي عاكس للضوء" },
    price: 9.5,
    category: "accessories",
    description: {
      en: "6ft nylon leash with reflective stitching for safe evening walks around Amman.",
      ar: "طوق نايلون بطول 6 أقدام مع خيوط عاكسة للضوء، مناسب للمشي الآمن في أمسيات عمّان.",
    },
  },
  {
    id: 8,
    slug: "adjustable-harness-medium",
    name: { en: "Adjustable Harness (Medium)", ar: "حزام صدر قابل للتعديل (مقاس متوسط)" },
    price: 12.0,
    category: "accessories",
    description: {
      en: "No-pull chest harness with padded straps, adjustable across 4 sizes.",
      ar: "حزام صدر مانع للجذب بأشرطة مبطّنة، قابل للتعديل على 4 مقاسات.",
    },
  },
  {
    id: 9,
    slug: "ceramic-food-bowl-set",
    name: { en: "Ceramic Food & Water Bowl Set", ar: "طقم أوعية سيراميك للطعام والماء" },
    price: 8.75,
    category: "accessories",
    description: {
      en: "Dishwasher-safe ceramic bowl pair with a non-slip base.",
      ar: "زوج أوعية سيراميك قابل للغسل في غسالة الصحون، بقاعدة مانعة للانزلاق.",
    },
  },
  {
    id: 10,
    slug: "oatmeal-grooming-shampoo",
    name: { en: "Oatmeal Grooming Shampoo", ar: "شامبو عناية بالشوفان" },
    price: 7.25,
    category: "grooming",
    description: {
      en: "Soap-free oatmeal formula that soothes dry, itchy skin on cats and dogs.",
      ar: "تركيبة شوفان خالية من الصابون تهدئ الجلد الجاف والحكة لدى القطط والكلاب.",
    },
  },
  {
    id: 11,
    slug: "slicker-brush-de-shedding",
    name: { en: "Slicker Brush — De-shedding", ar: "فرشاة تخليص الشعر الزائد" },
    price: 6.5,
    category: "grooming",
    description: {
      en: "Fine wire bristles lift loose fur and undercoat without scratching skin.",
      ar: "شعيرات معدنية ناعمة تزيل الشعر المتساقط والوبر الداخلي دون خدش الجلد.",
    },
  },
  {
    id: 12,
    slug: "nail-clipper-with-guard",
    name: { en: "Nail Clipper with Safety Guard", ar: "مقص أظافر بحاجز أمان" },
    price: 5.0,
    category: "grooming",
    description: {
      en: "Stainless steel clipper with a built-in guard to avoid cutting the quick.",
      ar: "مقص من الفولاذ المقاوم للصدأ مزوّد بحاجز أمان لتفادي قص العرق الحيوي.",
    },
  },
];

export function getProductsByCategory(slug: CategorySlug): Product[] {
  return products.filter((product) => product.category === slug);
}

export function getProduct(slug: string): Product | undefined {
  return products.find((product) => product.slug === slug);
}
