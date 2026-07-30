export const ORDER_STATUSES = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && (ORDER_STATUSES as readonly string[]).includes(value);
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

// Tailwind classes per status, so the list and detail pages badge
// consistently.
export const ORDER_STATUS_CLASSES: Record<OrderStatus, string> = {
  pending: "bg-marigold/20 text-marigold",
  processing: "bg-marigold/20 text-marigold",
  shipped: "bg-cloud/15 text-cloud",
  delivered: "bg-pine/30 text-cloud",
  cancelled: "bg-coral-deep/20 text-coral-deep",
};

export interface OrderItem {
  productSlug: string;
  // Orders placed before Phase 5 stored a plain string here; later ones store
  // the bilingual object. Historical rows are immutable snapshots, so both
  // shapes have to keep rendering — see itemName().
  name: { en: string; ar: string } | string;
  price: number;
  quantity: number;
}

export interface OrderRow {
  id: string;
  // null for a guest checkout — see guest_email instead.
  user_id: string | null;
  guest_email: string | null;
  items: OrderItem[];
  subtotal: number;
  delivery_fee: number;
  discount_amount: number;
  coupon_code: string | null;
  total: number;
  currency: string;
  payment_method: string;
  payment_ref: string | null;
  status: string;
  admin_note: string | null;
  delivery_name: string;
  delivery_phone: string;
  delivery_address: string;
  delivery_city: string;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  cancelled_by: string | null;
  created_at: string;
}

export interface OrderStatusHistoryRow {
  id: string;
  order_id: string;
  from_status: string | null;
  to_status: string;
  changed_by_email: string | null;
  created_at: string;
}

export function itemName(item: OrderItem): string {
  if (typeof item.name === "string") return item.name;
  return item.name?.en || item.productSlug;
}

export function orderTotal(order: Pick<OrderRow, "total">): number {
  return Number(order.total);
}

export function isGuestOrder(order: Pick<OrderRow, "user_id">): boolean {
  return order.user_id === null;
}
