import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProduct, getProducts } from "@/lib/products";
import { getPaymentProvider, isPaymentProviderId } from "@/lib/payments";

interface CheckoutBody {
  paymentMethod: string;
  simulateFailure?: boolean;
  delivery: {
    fullName: string;
    phone: string;
    address: string;
    city: string;
  };
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as CheckoutBody;
  const { paymentMethod, simulateFailure, delivery } = body;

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
  if (!user) {
    return NextResponse.json({ error: "Not logged in." }, { status: 401 });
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
  const items = cartRows.flatMap((row) => {
    const product = getProduct(catalog, row.product_slug);
    if (!product) return [];
    return [
      {
        productSlug: row.product_slug,
        // Store both locale names — this is a customer-facing record
        // (the confirmation page), not an internal-only log, so it needs
        // to render in whichever language the customer is using.
        name: product.name,
        price: product.price,
        quantity: row.quantity,
      },
    ];
  });

  const subtotal = items.reduce((total, item) => total + item.price * item.quantity, 0);

  const provider = getPaymentProvider(paymentMethod);
  if (!provider) {
    return NextResponse.json({ error: "Unknown payment method." }, { status: 400 });
  }

  const orderRef = crypto.randomUUID();
  const paymentResult = await provider.pay({
    amount: subtotal,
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
      currency: "JOD",
      payment_method: paymentMethod,
      payment_ref: paymentResult.providerRef,
      status: "paid",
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

  // Decrement stock for what was just ordered. Customers only have a
  // public-read policy on products, so this goes through the service role;
  // best-effort in the same way as the notification below — the order is
  // already paid and recorded, a stock-sync hiccup shouldn't fail it.
  try {
    const admin = createAdminClient();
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

  // Mock new-order notification (no Slack/real email this phase — just a
  // row the admin notifications feed reads back). Best-effort: a failure
  // here must never fail the checkout that already succeeded.
  try {
    const admin = createAdminClient();
    const itemSummary = items.map((item) => `${item.name.en} ×${item.quantity}`).join(", ");
    await admin.from("admin_notifications").insert({
      type: "new_order",
      recipient_email: null,
      subject: `New order from ${delivery.fullName}`,
      body: `Order ${order.id} — ${itemSummary}. Total ${subtotal.toFixed(2)} JOD via ${paymentMethod}. Deliver to: ${delivery.address}, ${delivery.city} (${delivery.phone}).`,
    });
  } catch (error) {
    console.error("Failed to log new-order admin notification", error);
  }

  return NextResponse.json({ orderId: order.id });
}
