"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { getProduct } from "@/lib/products";

// Cart line items are just { productSlug, quantity } — no name/price snapshot.
// That's deliberate: it's the same shape a `cart_items` row would take in
// Supabase (cart/user id, product id or slug, quantity), so Phase 3's
// login-merge is "read this array, upsert each row for the user, clear
// localStorage" rather than a redesign. Guest carts live in localStorage
// under CART_STORAGE_KEY; logged-in carts will read/write Supabase instead
// once auth lands, behind the same useCart() API so callers don't change.
export interface CartLine {
  productSlug: string;
  quantity: number;
}

const CART_STORAGE_KEY = "petsdaily.cart.v1";

function readStoredCart(): CartLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (line): line is CartLine =>
        typeof line?.productSlug === "string" && typeof line?.quantity === "number"
    );
  } catch {
    return [];
  }
}

interface CartContextValue {
  lines: CartLine[];
  itemCount: number;
  isHydrated: boolean;
  addItem: (productSlug: string, quantity?: number) => void;
  updateQuantity: (productSlug: string, quantity: number) => void;
  removeItem: (productSlug: string) => void;
  clear: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  // Load from localStorage after mount only, to avoid an SSR/client markup
  // mismatch (the server always renders an empty cart). This is a one-time
  // sync from an external store on mount, not a reactive cascade.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read from localStorage (an external store) on mount, required to avoid an SSR hydration mismatch
    setLines(readStoredCart());
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(lines));
  }, [lines, isHydrated]);

  const addItem = useCallback((productSlug: string, quantity = 1) => {
    setLines((current) => {
      const existing = current.find((line) => line.productSlug === productSlug);
      if (existing) {
        return current.map((line) =>
          line.productSlug === productSlug
            ? { ...line, quantity: line.quantity + quantity }
            : line
        );
      }
      return [...current, { productSlug, quantity }];
    });
  }, []);

  const updateQuantity = useCallback((productSlug: string, quantity: number) => {
    setLines((current) =>
      quantity <= 0
        ? current.filter((line) => line.productSlug !== productSlug)
        : current.map((line) =>
            line.productSlug === productSlug ? { ...line, quantity } : line
          )
    );
  }, []);

  const removeItem = useCallback((productSlug: string) => {
    setLines((current) => current.filter((line) => line.productSlug !== productSlug));
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const itemCount = useMemo(
    () => lines.reduce((total, line) => total + line.quantity, 0),
    [lines]
  );

  const value = useMemo(
    () => ({ lines, itemCount, isHydrated, addItem, updateQuantity, removeItem, clear }),
    [lines, itemCount, isHydrated, addItem, updateQuantity, removeItem, clear]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within a CartProvider");
  return context;
}

export interface CartLineWithProduct extends CartLine {
  name: string;
  price: number;
  lineTotal: number;
}

export function useCartLinesWithProducts(locale: "en" | "ar"): CartLineWithProduct[] {
  const { lines } = useCart();
  return useMemo(
    () =>
      lines.flatMap((line) => {
        const product = getProduct(line.productSlug);
        if (!product) return [];
        return [
          {
            ...line,
            name: product.name[locale],
            price: product.price,
            lineTotal: product.price * line.quantity,
          },
        ];
      }),
    [lines, locale]
  );
}
