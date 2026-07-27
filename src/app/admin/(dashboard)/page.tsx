import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProducts } from "@/lib/products";
import { AdminCard } from "@/components/admin/AdminUI";
import { BarChart } from "@/components/admin/BarChart";
import { cn } from "@/lib/utils";

interface OrderItem {
  productSlug: string;
  // Pre-Phase-5 orders stored this as a plain string; only later orders use
  // the { en, ar } shape (see /api/checkout/route.ts). Handle both when
  // reading historical order rows back for the dashboard.
  name: { en: string; ar: string } | string;
  price: number;
  quantity: number;
}

function itemNameEn(item: OrderItem): string {
  return typeof item.name === "string" ? item.name : item.name?.en || item.productSlug;
}

interface OrderRow {
  id: string;
  subtotal: number;
  payment_method: string;
  items: OrderItem[];
  created_at: string;
}

type RangeKey = "today" | "7d" | "30d" | "custom";

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function dayLabel(date: Date): string {
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function money(value: number): string {
  return `${value.toFixed(2)} JOD`;
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const range: RangeKey = (["today", "7d", "30d", "custom"] as const).includes(params.range as RangeKey)
    ? (params.range as RangeKey)
    : "7d";

  const now = new Date();
  const todayStart = startOfDay(now);

  let rangeStart: Date;
  let rangeEnd: Date = now;
  if (range === "today") {
    rangeStart = todayStart;
  } else if (range === "7d") {
    rangeStart = new Date(todayStart.getTime() - 6 * 86400000);
  } else if (range === "30d") {
    rangeStart = new Date(todayStart.getTime() - 29 * 86400000);
  } else {
    rangeStart = params.from ? new Date(params.from) : new Date(todayStart.getTime() - 6 * 86400000);
    rangeEnd = params.to ? new Date(new Date(params.to).getTime() + 86400000 - 1) : now;
  }

  const supabase = createAdminClient();
  const [{ data: orderRows }, products] = await Promise.all([
    supabase
      .from("orders")
      .select("id, subtotal, payment_method, items, created_at")
      .order("created_at", { ascending: true }),
    getProducts(supabase, { includeInactive: true }),
  ]);

  const orders = (orderRows ?? []) as OrderRow[];

  const weekStart = new Date(todayStart.getTime() - 6 * 86400000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const sumSince = (since: Date) =>
    orders
      .filter((order) => new Date(order.created_at) >= since)
      .reduce((total, order) => total + Number(order.subtotal), 0);

  const todaySales = sumSince(todayStart);
  const weekSales = sumSince(weekStart);
  const monthSales = sumSince(monthStart);
  const totalOrders = orders.length;
  const totalSales = orders.reduce((total, order) => total + Number(order.subtotal), 0);
  const averageOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;

  const rangeOrders = orders.filter((order) => {
    const created = new Date(order.created_at);
    return created >= rangeStart && created <= rangeEnd;
  });

  // Chart: one bar per calendar day across the range.
  const dayBuckets = new Map<string, number>();
  for (
    let cursor = startOfDay(rangeStart);
    cursor <= rangeEnd;
    cursor = new Date(cursor.getTime() + 86400000)
  ) {
    dayBuckets.set(cursor.toDateString(), 0);
  }
  for (const order of rangeOrders) {
    const key = startOfDay(new Date(order.created_at)).toDateString();
    dayBuckets.set(key, (dayBuckets.get(key) ?? 0) + Number(order.subtotal));
  }
  const chartData = Array.from(dayBuckets.entries()).map(([key, value]) => ({
    label: dayLabel(new Date(key)),
    value,
  }));

  // Payment method breakdown.
  const byMethod = new Map<string, { count: number; total: number }>();
  for (const order of rangeOrders) {
    const entry = byMethod.get(order.payment_method) ?? { count: 0, total: 0 };
    entry.count += 1;
    entry.total += Number(order.subtotal);
    byMethod.set(order.payment_method, entry);
  }

  // Top products by quantity sold in range.
  const byProduct = new Map<string, { name: string; quantity: number; revenue: number }>();
  for (const order of rangeOrders) {
    for (const item of order.items ?? []) {
      const entry = byProduct.get(item.productSlug) ?? { name: itemNameEn(item), quantity: 0, revenue: 0 };
      entry.quantity += item.quantity;
      entry.revenue += item.price * item.quantity;
      byProduct.set(item.productSlug, entry);
    }
  }
  const topProducts = Array.from(byProduct.values())
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);

  const lowStockProducts = products
    .filter((product) => product.stock <= product.lowStockThreshold)
    .sort((a, b) => a.stock - b.stock);

  const rangeLinks: { key: RangeKey; label: string }[] = [
    { key: "today", label: "Today" },
    { key: "7d", label: "7 days" },
    { key: "30d", label: "30 days" },
    { key: "custom", label: "Custom" },
  ];

  return (
    <div>
      <h1 className="font-body text-2xl font-bold text-cloud">Dashboard</h1>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <AdminCard>
          <p className="font-body text-xs uppercase tracking-wide text-cloud/50">Today&apos;s sales</p>
          <p className="mt-2 font-body text-xl font-bold text-cloud">{money(todaySales)}</p>
        </AdminCard>
        <AdminCard>
          <p className="font-body text-xs uppercase tracking-wide text-cloud/50">This week</p>
          <p className="mt-2 font-body text-xl font-bold text-cloud">{money(weekSales)}</p>
        </AdminCard>
        <AdminCard>
          <p className="font-body text-xs uppercase tracking-wide text-cloud/50">This month</p>
          <p className="mt-2 font-body text-xl font-bold text-cloud">{money(monthSales)}</p>
        </AdminCard>
        <AdminCard>
          <p className="font-body text-xs uppercase tracking-wide text-cloud/50">Total orders</p>
          <p className="mt-2 font-body text-xl font-bold text-cloud">{totalOrders}</p>
        </AdminCard>
        <AdminCard>
          <p className="font-body text-xs uppercase tracking-wide text-cloud/50">Avg. order value</p>
          <p className="mt-2 font-body text-xl font-bold text-cloud">{money(averageOrderValue)}</p>
        </AdminCard>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-2">
        {rangeLinks.map((link) => (
          <Link
            key={link.key}
            href={`/admin?range=${link.key}`}
            className={cn(
              "rounded-full px-4 py-1.5 font-body text-sm font-semibold transition-colors",
              range === link.key ? "bg-marigold/20 text-marigold" : "border border-cloud/20 text-cloud hover:bg-cloud/10"
            )}
          >
            {link.label}
          </Link>
        ))}
        {range === "custom" && (
          <form method="get" className="flex items-center gap-2">
            <input type="hidden" name="range" value="custom" />
            <input
              type="date"
              name="from"
              defaultValue={params.from}
              className="rounded-lg border border-cloud/20 bg-ink px-2 py-1.5 font-body text-sm text-cloud"
            />
            <span className="text-cloud/50">–</span>
            <input
              type="date"
              name="to"
              defaultValue={params.to}
              className="rounded-lg border border-cloud/20 bg-ink px-2 py-1.5 font-body text-sm text-cloud"
            />
            <button type="submit" className="rounded-full bg-marigold px-4 py-1.5 font-body text-sm font-semibold text-ink">
              Apply
            </button>
          </form>
        )}
      </div>

      <AdminCard className="mt-6">
        <h2 className="font-body text-lg font-semibold text-cloud">Sales over time</h2>
        <div className="mt-4">
          <BarChart data={chartData} valueLabel={money} />
        </div>
      </AdminCard>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <AdminCard>
          <h2 className="font-body text-lg font-semibold text-cloud">Orders by payment method</h2>
          <table className="mt-4 w-full border-collapse font-body text-sm text-cloud">
            <thead>
              <tr className="border-b border-cloud/10 text-cloud/60">
                <th className="py-2 text-start">Method</th>
                <th className="py-2 text-start">Orders</th>
                <th className="py-2 text-start">Total</th>
              </tr>
            </thead>
            <tbody>
              {Array.from(byMethod.entries()).map(([method, entry]) => (
                <tr key={method} className="border-b border-cloud/5">
                  <td className="py-2 capitalize">{method}</td>
                  <td className="py-2">{entry.count}</td>
                  <td className="py-2">{money(entry.total)}</td>
                </tr>
              ))}
              {byMethod.size === 0 && (
                <tr>
                  <td colSpan={3} className="py-2 text-cloud/60">
                    No orders in this range.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </AdminCard>

        <AdminCard>
          <h2 className="font-body text-lg font-semibold text-cloud">Top products</h2>
          <table className="mt-4 w-full border-collapse font-body text-sm text-cloud">
            <thead>
              <tr className="border-b border-cloud/10 text-cloud/60">
                <th className="py-2 text-start">Product</th>
                <th className="py-2 text-start">Qty sold</th>
                <th className="py-2 text-start">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {topProducts.map((product) => (
                <tr key={product.name} className="border-b border-cloud/5">
                  <td className="py-2">{product.name}</td>
                  <td className="py-2">{product.quantity}</td>
                  <td className="py-2">{money(product.revenue)}</td>
                </tr>
              ))}
              {topProducts.length === 0 && (
                <tr>
                  <td colSpan={3} className="py-2 text-cloud/60">
                    No orders in this range.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </AdminCard>
      </div>

      <AdminCard className="mt-6">
        <h2 className="font-body text-lg font-semibold text-cloud">Low stock</h2>
        <p className="mt-1 font-body text-sm text-cloud/60">
          Products at or below their low-stock threshold.
        </p>
        <table className="mt-4 w-full border-collapse font-body text-sm text-cloud">
          <thead>
            <tr className="border-b border-cloud/10 text-cloud/60">
              <th className="py-2 text-start">Product</th>
              <th className="py-2 text-start">Stock</th>
              <th className="py-2 text-start">Threshold</th>
            </tr>
          </thead>
          <tbody>
            {lowStockProducts.map((product) => (
              <tr key={product.id} className="border-b border-cloud/5">
                <td className="py-2">{product.name.en}</td>
                <td className="py-2">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-xs font-semibold",
                      product.stock <= 0 ? "bg-coral-deep/20 text-coral-deep" : "bg-marigold/20 text-marigold"
                    )}
                  >
                    {product.stock}
                  </span>
                </td>
                <td className="py-2">{product.lowStockThreshold}</td>
              </tr>
            ))}
            {lowStockProducts.length === 0 && (
              <tr>
                <td colSpan={3} className="py-2 text-cloud/60">
                  Nothing low on stock right now.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </AdminCard>
    </div>
  );
}
