"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { effectivePrice, getProduct, type Product } from "@/lib/products";

// Cart line items are just { productSlug, quantity } — no name/price snapshot.
// That's deliberate: it's the same shape a Supabase `cart_items` row takes
// (user_id, product_slug, quantity), so a guest cart merges into the
// server-backed one with no redesign. Guests are localStorage-backed;
// logged-in users read/write cart_items directly (RLS: auth.uid() = user_id
// — see supabase/schema.sql). On sign-in, whatever was in localStorage is
// merged (quantities added, not overwritten) into the user's Supabase cart
// and localStorage is cleared.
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

async function fetchServerCart(
  supabase: SupabaseClient,
  userId: string
): Promise<CartLine[]> {
  const { data, error } = await supabase
    .from("cart_items")
    .select("product_slug, quantity")
    .eq("user_id", userId);

  if (error || !data) return [];
  return data.map((row) => ({ productSlug: row.product_slug, quantity: row.quantity }));
}

async function mergeGuestCartIntoServer(
  supabase: SupabaseClient,
  userId: string,
  guestLines: CartLine[]
): Promise<CartLine[]> {
  const existing = await fetchServerCart(supabase, userId);
  if (guestLines.length === 0) return existing;

  const merged = new Map<string, number>();
  existing.forEach((line) => merged.set(line.productSlug, line.quantity));
  guestLines.forEach((line) =>
    merged.set(line.productSlug, (merged.get(line.productSlug) ?? 0) + line.quantity)
  );

  const rows = Array.from(merged.entries()).map(([productSlug, quantity]) => ({
    user_id: userId,
    product_slug: productSlug,
    quantity,
  }));

  const { error } = await supabase
    .from("cart_items")
    .upsert(rows, { onConflict: "user_id,product_slug" });

  if (error) {
    console.error("Cart merge failed", error);
    // Nothing was actually written — return the last known-good server
    // state, not the (possibly invalid) computed merge. Applying the failed
    // value to local state would desync the client from the database.
    return existing;
  }

  return rows.map((row) => ({ productSlug: row.product_slug, quantity: row.quantity }));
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
  const [userId, setUserId] = useState<string | null>(null);

  const [supabase] = useState(() => createClient());

  const userIdRef = useRef<string | null>(null);
  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  const linesRef = useRef<CartLine[]>([]);
  useEffect(() => {
    linesRef.current = lines;
  }, [lines]);

  // Tracks which user we've already run the guest-cart merge for, set
  // synchronously (not via effect) so a same-tick repeat SIGNED_IN event
  // can't slip through before React re-renders. See the SIGNED_IN handler.
  const mergedUserIdRef = useRef<string | null>(null);

  // Load the right initial cart (server-backed if already logged in, else
  // localStorage), then merge on any sign-in that happens during this
  // session. A page load with an existing session fires "INITIAL_SESSION",
  // not "SIGNED_IN", so this only merges on an actual, in-session login —
  // never re-merges an already-logged-in user's cart on every reload.
  useEffect(() => {
    let active = true;

    (async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const currentUserId = session?.user?.id ?? null;
      mergedUserIdRef.current = currentUserId;

      const initialLines = currentUserId
        ? await fetchServerCart(supabase, currentUserId)
        : readStoredCart();

      if (!active) return;
      setUserId(currentUserId);
      setLines(initialLines);
      setIsHydrated(true);
    })();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session?.user) {
        const newUserId = session.user.id;
        // Guard against merging more than once for the same user. Without
        // this, a SIGNED_IN event that fires again for an already-merged
        // session (observed in practice — Supabase's cross-tab session sync
        // can redeliver it) would re-add the user's own already-merged
        // server quantities as if they were a fresh guest cart, compounding
        // without bound on every repeat firing.
        if (mergedUserIdRef.current === newUserId) return;
        mergedUserIdRef.current = newUserId;

        // Only treat the in-memory lines as a "guest cart" to merge if we
        // weren't already signed in as this same user — otherwise (e.g. a
        // redundant SIGNED_IN firing after the merge already ran) `lines`
        // is server-derived, not a guest cart, and must not be re-merged.
        const guestSnapshot = userIdRef.current === newUserId ? [] : linesRef.current;

        mergeGuestCartIntoServer(supabase, newUserId, guestSnapshot).then((merged) => {
          window.localStorage.removeItem(CART_STORAGE_KEY);
          setUserId(newUserId);
          setLines(merged);
        });
      } else if (event === "SIGNED_OUT") {
        mergedUserIdRef.current = null;
        setUserId(null);
        setLines(readStoredCart());
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  // Guests persist to localStorage. Logged-in users' cart lives in
  // cart_items (written directly by each mutation below), so skip this
  // entirely once userId is set — otherwise a stale guest cart could
  // resurface after logout.
  useEffect(() => {
    if (!isHydrated || userId) return;
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(lines));
  }, [lines, isHydrated, userId]);

  const addItem = useCallback((productSlug: string, quantity = 1) => {
    setLines((current) => {
      const existing = current.find((line) => line.productSlug === productSlug);
      const next = existing
        ? current.map((line) =>
            line.productSlug === productSlug
              ? { ...line, quantity: line.quantity + quantity }
              : line
          )
        : [...current, { productSlug, quantity }];

      if (userIdRef.current) {
        const newQuantity = (existing?.quantity ?? 0) + quantity;
        supabase
          .from("cart_items")
          .upsert(
            { user_id: userIdRef.current, product_slug: productSlug, quantity: newQuantity },
            { onConflict: "user_id,product_slug" }
          )
          .then(({ error }) => error && console.error("Add to cart failed", error));
      }

      return next;
    });
  }, [supabase]);

  const updateQuantity = useCallback((productSlug: string, quantity: number) => {
    setLines((current) =>
      quantity <= 0
        ? current.filter((line) => line.productSlug !== productSlug)
        : current.map((line) =>
            line.productSlug === productSlug ? { ...line, quantity } : line
          )
    );

    if (!userIdRef.current) return;
    if (quantity <= 0) {
      supabase
        .from("cart_items")
        .delete()
        .eq("user_id", userIdRef.current)
        .eq("product_slug", productSlug)
        .then(({ error }) => error && console.error("Cart update failed", error));
    } else {
      supabase
        .from("cart_items")
        .upsert(
          { user_id: userIdRef.current, product_slug: productSlug, quantity },
          { onConflict: "user_id,product_slug" }
        )
        .then(({ error }) => error && console.error("Cart update failed", error));
    }
  }, [supabase]);

  const removeItem = useCallback((productSlug: string) => {
    setLines((current) => current.filter((line) => line.productSlug !== productSlug));

    if (userIdRef.current) {
      supabase
        .from("cart_items")
        .delete()
        .eq("user_id", userIdRef.current)
        .eq("product_slug", productSlug)
        .then(({ error }) => error && console.error("Remove from cart failed", error));
    }
  }, [supabase]);

  const clear = useCallback(() => {
    setLines([]);
    if (userIdRef.current) {
      supabase
        .from("cart_items")
        .delete()
        .eq("user_id", userIdRef.current)
        .then(({ error }) => error && console.error("Clear cart failed", error));
    } else {
      window.localStorage.removeItem(CART_STORAGE_KEY);
    }
  }, [supabase]);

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
  // The price actually charged (product.discountPrice when set) — every
  // total in the cart/checkout UI is built from this, never from
  // originalPrice. originalPrice/hasDiscount exist only so the cart line
  // can render the same strikethrough treatment as everywhere else.
  price: number;
  originalPrice: number;
  hasDiscount: boolean;
  lineTotal: number;
}

// `products` is fetched once server-side and passed down by the page (see
// /cart and /checkout), not fetched here — keeps this a plain sync hook.
export function useCartLinesWithProducts(
  locale: "en" | "ar",
  products: Product[]
): CartLineWithProduct[] {
  const { lines } = useCart();
  return useMemo(
    () =>
      lines.flatMap((line) => {
        const product = getProduct(products, line.productSlug);
        if (!product) return [];
        const price = effectivePrice(product);
        return [
          {
            ...line,
            name: product.name[locale],
            price,
            originalPrice: product.price,
            hasDiscount: product.discountPrice !== null && product.discountPrice < product.price,
            lineTotal: price * line.quantity,
          },
        ];
      }),
    [lines, locale, products]
  );
}
