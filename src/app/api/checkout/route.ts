import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { effectivePrice, getProduct, getProducts } from "@/lib/products";
import { getPaymentProvider, isPaymentProviderId, type PaymentProviderId } from "@/lib/payments";
import { getSiteSettings } from "@/lib/site-settings";
import { calculateDelivery } from "@/lib/delivery";
import { lookupCoupon, type CouponIdentity } from "@/lib/coupons";
import { recordChatSales } from "@/lib/chat/attribution";

interface CheckoutBody {
  paymentMethod: string;
  simulateFailure?: boolean;
  couponCode?: string | null;
  // Logged-in checkout only: remember phone/address/city on the customer's
  // profile for the next checkout (ignored for guests).
  saveAddress?: boolean;
  // Only sent (and only trusted for which slugs/quantities to look up —
  // never for price) when checking out as a guest, whose cart lives in
  // browser localStorage rather than the server-side cart_items table.
  guestLines?: { productSlug: string; quantity: number }[];
  delivery: {
    fullName: string;
    phone: string;
    address: string;
    city: string;
    // Only required for guest checkout — a logged-in user's email comes
    // from their session, not the form.
    email?: string;
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  const body = (await request.json()) as CheckoutBody;
  const { paymentMethod, simulateFailure, couponCode, guestLines, delivery, saveAddress } = body;

  if (!delivery?.fullName || !delivery?.phone || !delivery?.address || !delivery?.city) {
    return NextResponse.json({ error: "Missing delivery details." }, { status: 400 });
  }
  if (!isPaymentProviderId(paymentMethod)) {
    return NextResponse.json({ error: "Unknown payment method." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Guest checkout: no session at all. Require an email so the order is
  // recognizable later (and claimable if they sign up with it — see
  // /api/auth/claim-guest-orders). The existing logged-in path below is
  // untouched.
  if (!user) {
    if (!delivery.email || !EMAIL_RE.test(delivery.email)) {
      return NextResponse.json({ error: "A valid email is required." }, { status: 400 });
    }
    return handleGuestCheckout(guestLines ?? [], delivery, paymentMethod, simulateFailure, couponCode ?? null);
  }

  // Recompute the order from the user's server-side cart — never trust a
  // client-submitted total.
  const { data: cartRows, error: cartError } = await supabase
    .from("cart_items")
    .select("product_slug, quantity")
    .eq("user_id", user.id);

  if (cartError) {
    return NextResponse.json({ error: cartError.message }, { status: 500 });
  }
  if (!cartRows || cartRows.length === 0) {
    return NextResponse.json({ error: "Cart is empty." }, { status: 400 });
  }

  const catalog = await getProducts(supabase);
  const { items, subtotal } = buildItems(cartRows, catalog);
  if (items.length === 0) {
    return NextResponse.json({ error: "Cart is empty." }, { status: 400 });
  }

  const settings = await getSiteSettings(supabase);
  const delivery_fee = calculateDelivery(subtotal, settings).fee;

  const admin = createAdminClient();
  const { discountAmount, appliedCouponCode, couponError } = await resolveCoupon(
    admin,
    couponCode,
    subtotal,
    { userId: user.id }
  );
  if (couponError) return NextResponse.json({ error: couponError }, { status: 400 });

  const total = Math.max(0, subtotal - discountAmount + delivery_fee);

  const provider = getPaymentProvider(paymentMethod);
  if (!provider) {
    return NextResponse.json({ error: "Unknown payment method." }, { status: 400 });
  }

  const orderRef = crypto.randomUUID();
  const paymentResult = await provider.pay({
    amount: total,
    currency: "JOD",
    orderRef,
    simulateFailure,
  });

  if (!paymentResult.success) {
    return NextResponse.json(
      { error: paymentResult.error ?? "Payment failed." },
      { status: 402 }
    );
  }

  const { data: order, error: insertError } = await supabase
    .from("orders")
    .insert({
      user_id: user.id,
      items,
      subtotal,
      delivery_fee,
      discount_amount: discountAmount,
      coupon_code: appliedCouponCode,
      total,
      currency: "JOD",
      payment_method: paymentMethod,
      payment_ref: paymentResult.providerRef,
      // Fulfilment lifecycle starts here; payment success is already implied
      // by this row existing at all (see supabase/schema.sql).
      status: "pending",
      delivery_name: delivery.fullName,
      delivery_phone: delivery.phone,
      delivery_address: delivery.address,
      delivery_city: delivery.city,
    })
    .select("id")
    .single();

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  // Order is recorded — clear the cart it was placed from.
  await supabase.from("cart_items").delete().eq("user_id", user.id);

  await Promise.all([
    decrementStock(admin, cartRows, catalog),
    redeemCoupon(admin, appliedCouponCode),
    logNewOrderNotification(admin, order.id, delivery.fullName, items, total, paymentMethod, delivery),
    recordChatSales(admin, { id: order.id, userId: user.id, items }),
    saveAddress === true ? saveDeliveryAddress(supabase, user.id, delivery) : Promise.resolve(),
  ]);

  return NextResponse.json({ orderId: order.id });
}

async function handleGuestCheckout(
  guestLines: { productSlug: string; quantity: number }[],
  delivery: CheckoutBody["delivery"],
  paymentMethod: PaymentProviderId,
  simulateFailure: boolean | undefined,
  couponCode: string | null
) {
  // A guest has no cart_items row (that table is keyed by an authenticated
  // user_id) — guest carts only ever live in browser localStorage, so the
  // client sends which slugs/quantities to look up. Still fully
  // server-verified: price, stock, and the catalog itself are all read
  // fresh here, never taken from the client.
  const sanitizedLines = guestLines.filter(
    (line) =>
      typeof line?.productSlug === "string" &&
      Number.isFinite(line.quantity) &&
      line.quantity > 0
  );
  if (sanitizedLines.length === 0) {
    return NextResponse.json({ error: "Cart is empty." }, { status: 400 });
  }

  // No session, so use the same anon-key client the storefront reads
  // products with (public SELECT policy) for the catalog + settings, and
  // the service role only for the actual write (order insert has no RLS
  // policy permitting a null-user_id row from the anon key).
  const normalizedLines = sanitizedLines.map((line) => ({
    product_slug: line.productSlug,
    quantity: line.quantity,
  }));

  const supabase = await createClient();
  const catalog = await getProducts(supabase);
  const { items, subtotal } = buildItems(normalizedLines, catalog);
  if (items.length === 0) {
    return NextResponse.json({ error: "Cart is empty." }, { status: 400 });
  }

  const settings = await getSiteSettings(supabase);
  const delivery_fee = calculateDelivery(subtotal, settings).fee;

  const admin = createAdminClient();
  const { discountAmount, appliedCouponCode, couponError } = await resolveCoupon(
    admin,
    couponCode,
    subtotal,
    { guestEmail: delivery.email }
  );
  if (couponError) return NextResponse.json({ error: couponError }, { status: 400 });

  const total = Math.max(0, subtotal - discountAmount + delivery_fee);

  const provider = getPaymentProvider(paymentMethod);
  if (!provider) {
    return NextResponse.json({ error: "Unknown payment method." }, { status: 400 });
  }

  const orderRef = crypto.randomUUID();
  const paymentResult = await provider.pay({
    amount: total,
    currency: "JOD",
    orderRef,
    simulateFailure,
  });

  if (!paymentResult.success) {
    return NextResponse.json(
      { error: paymentResult.error ?? "Payment failed." },
      { status: 402 }
    );
  }

  const { data: order, error: insertError } = await admin
    .from("orders")
    .insert({
      user_id: null,
      guest_email: delivery.email,
      items,
      subtotal,
      delivery_fee,
      discount_amount: discountAmount,
      coupon_code: appliedCouponCode,
      total,
      currency: "JOD",
      payment_method: paymentMethod,
      payment_ref: paymentResult.providerRef,
      status: "pending",
      delivery_name: delivery.fullName,
      delivery_phone: delivery.phone,
      delivery_address: delivery.address,
      delivery_city: delivery.city,
    })
    .select("id")
    .single();

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  await Promise.all([
    decrementStock(admin, normalizedLines, catalog),
    redeemCoupon(admin, appliedCouponCode),
    logNewOrderNotification(admin, order.id, delivery.fullName, items, total, paymentMethod, delivery),
  ]);

  return NextResponse.json({ orderId: order.id, guestEmail: delivery.email });
}

function buildItems(
  cartRows: { product_slug: string; quantity: number }[],
  catalog: Awaited<ReturnType<typeof getProducts>>
) {
  const items = cartRows.flatMap((row) => {
    const product = getProduct(catalog, row.product_slug);
    if (!product) return [];
    return [
      {
        productSlug: row.product_slug,
        name: product.name,
        // The price actually charged — a product's discount_price when
        // set, never the regular price. This is what ends up on the
        // immutable order-item snapshot, so past orders keep showing
        // whatever was really paid even if the discount changes later.
        price: effectivePrice(product),
        quantity: row.quantity,
      },
    ];
  });
  const subtotal = items.reduce((total, item) => total + item.price * item.quantity, 0);
  return { items, subtotal };
}

async function resolveCoupon(
  admin: ReturnType<typeof createAdminClient>,
  couponCode: string | null | undefined,
  subtotal: number,
  identity: CouponIdentity
) {
  if (!couponCode) return { discountAmount: 0, appliedCouponCode: null, couponError: null };

  const result = await lookupCoupon(admin, couponCode, subtotal, identity);
  if (!result.ok) {
    const messages: Record<string, string> = {
      not_found: "That coupon code isn't valid.",
      inactive: "That coupon is no longer active.",
      expired: "That coupon has expired.",
      limit_reached: "That coupon has reached its usage limit.",
      not_eligible: "That coupon isn't available for your account.",
    };
    return { discountAmount: 0, appliedCouponCode: null, couponError: messages[result.reason] };
  }
  return { discountAmount: result.discountAmount, appliedCouponCode: result.coupon.code, couponError: null };
}

async function redeemCoupon(admin: ReturnType<typeof createAdminClient>, code: string | null) {
  if (!code) return;
  try {
    // Atomic conditional increment — only counts if still under its limit,
    // so two near-simultaneous checkouts against the last remaining
    // redemption can't both succeed. Only called after payment succeeds,
    // never on "apply" (see /api/coupons/apply).
    const { data: coupon } = await admin
      .from("coupons")
      .select("id, usage_limit, redemption_count")
      .eq("code_lower", code.toLowerCase())
      .maybeSingle();
    if (!coupon) return;

    await admin
      .from("coupons")
      .update({ redemption_count: coupon.redemption_count + 1 })
      .eq("id", coupon.id)
      .or(`usage_limit.is.null,redemption_count.lt.${coupon.usage_limit ?? 0}`);
  } catch (error) {
    console.error("Failed to increment coupon redemption count", error);
  }
}

// Runs with the customer's own session: the "Users manage their own
// profile" RLS policy limits the write to their row. Only after the order
// succeeded, and a failure here never affects the order.
async function saveDeliveryAddress(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  delivery: CheckoutBody["delivery"]
) {
  try {
    const { error } = await supabase.from("customer_profiles").upsert(
      {
        user_id: userId,
        saved_phone: delivery.phone.trim().slice(0, 30),
        saved_address: delivery.address.trim().slice(0, 300),
        saved_city: delivery.city.trim().slice(0, 100),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );
    if (error) throw error;
  } catch (error) {
    console.error("Failed to save delivery address", error);
  }
}

async function decrementStock(
  admin: ReturnType<typeof createAdminClient>,
  cartRows: { product_slug: string; quantity: number }[],
  catalog: Awaited<ReturnType<typeof getProducts>>
) {
  try {
    for (const row of cartRows) {
      const product = getProduct(catalog, row.product_slug);
      if (!product) continue;
      await admin
        .from("products")
        .update({ stock: Math.max(0, product.stock - row.quantity) })
        .eq("id", product.id);
    }
  } catch (error) {
    console.error("Failed to decrement product stock after checkout", error);
  }
}

async function logNewOrderNotification(
  admin: ReturnType<typeof createAdminClient>,
  orderId: string,
  fullName: string,
  items: { name: { en: string; ar: string } | string; quantity: number }[],
  total: number,
  paymentMethod: string,
  delivery: CheckoutBody["delivery"]
) {
  try {
    const itemSummary = items
      .map((item) => `${typeof item.name === "string" ? item.name : item.name.en} ×${item.quantity}`)
      .join(", ");
    await admin.from("admin_notifications").insert({
      type: "new_order",
      recipient_email: null,
      subject: `New order from ${fullName}`,
      body: `Order ${orderId} — ${itemSummary}. Total ${total.toFixed(2)} JOD via ${paymentMethod}. Deliver to: ${delivery.address}, ${delivery.city} (${delivery.phone}).`,
    });
  } catch (error) {
    console.error("Failed to log new-order admin notification", error);
  }
}
