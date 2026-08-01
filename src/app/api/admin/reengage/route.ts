import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin/require-admin";

function composeEmail(reason: "abandoned_cart" | "no_order", identifier: string, couponCode: string | null) {
  const couponLine = couponCode
    ? `\n\nUse code ${couponCode} at checkout for a discount on your order.`
    : "";
  if (reason === "abandoned_cart") {
    return {
      subject: "You left something in your cart at PetsDaily 🐾",
      body: `Hi ${identifier},\n\nWe noticed you added items to your cart but haven't checked out yet. Your pets' favorites are still waiting for you — complete your order today!${couponLine}\n\nVisit petsdaily.jo to finish checking out.\n\n— The PetsDaily team`,
    };
  }
  return {
    subject: "We miss you at PetsDaily 🐾",
    body: `Hi ${identifier},\n\nThanks for joining PetsDaily! We noticed you haven't placed an order yet. Take a look at our latest pet supplies and enjoy fast delivery across Amman.${couponLine}\n\nVisit petsdaily.jo to shop now.\n\n— The PetsDaily team`,
  };
}

export async function POST(request: NextRequest) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const body = await request.json();
  const { userIds, reason, couponCode } = body as {
    userIds: string[];
    reason: "abandoned_cart" | "no_order";
    couponCode?: string | null;
  };

  if (!Array.isArray(userIds) || userIds.length === 0 || !["abandoned_cart", "no_order"].includes(reason)) {
    return NextResponse.json({ error: "Missing userIds or reason." }, { status: 400 });
  }

  const {
    data: { users },
  } = await guard.supabase.auth.admin.listUsers({ perPage: 1000 });
  const byId = new Map(users.map((user) => [user.id, user]));

  const notifications = userIds
    .map((userId) => byId.get(userId))
    .filter((user): user is NonNullable<typeof user> => Boolean(user))
    .map((user) => {
      const identifier = user.email || user.phone || "there";
      const { subject, body: emailBody } = composeEmail(reason, identifier, couponCode ?? null);
      return {
        type: "reengagement_email" as const,
        recipient_email: user.email || null,
        subject,
        body: emailBody,
      };
    });

  const { error } = await guard.supabase.from("admin_notifications").insert(notifications);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json({ sent: notifications.length, notifications });
}
