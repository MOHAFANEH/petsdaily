import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminCard } from "@/components/admin/AdminUI";
import { historyForAdmin } from "@/lib/chat/store";
import { customerLabels } from "@/lib/admin/chat-admin";
import { estimateCostUsd, formatTokens, formatUsd, tokensFromRow, totalTokens } from "@/lib/chat/pricing";
import { ORDER_STATUS_CLASSES, ORDER_STATUS_LABELS, isOrderStatus } from "@/lib/orders";
import { cn } from "@/lib/utils";

const UUID_RE = /^[0-9a-f-]{36}$/i;

interface TokenRow {
  id: string;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
}

interface SaleRow {
  order_id: string;
  product_slug: string;
  quantity: number;
  revenue: number | string;
  added_to_cart_at: string;
  created_at: string;
  orders: { status: string } | null;
}

export default async function AdminChatDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const admin = createAdminClient();
  const { data: conversation } = await admin
    .from("chat_conversations")
    .select("id, user_id, guest_session_id, locale, created_at")
    .eq("id", id)
    .maybeSingle();
  if (!conversation) notFound();

  // Photos come back as 10-minute signed URLs from the private bucket.
  const [messages, labels, { data: tokenData }, { data: salesData }, { data: productData }] = await Promise.all([
    historyForAdmin(admin, id),
    customerLabels(admin, conversation.user_id ? [conversation.user_id] : []),
    admin
      .from("chat_messages")
      .select("id, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens")
      .eq("conversation_id", id)
      .limit(1000),
    admin
      .from("chat_sales")
      .select("order_id, product_slug, quantity, revenue, added_to_cart_at, created_at, orders(status)")
      .eq("conversation_id", id)
      .order("created_at", { ascending: false }),
    admin.from("products").select("slug, name_en"),
  ]);
  const who = conversation.user_id ? labels.get(conversation.user_id) : "Guest";

  const tokensById = new Map(((tokenData ?? []) as TokenRow[]).map((row) => [row.id, tokensFromRow(row)]));
  const totals = [...tokensById.values()].reduce(
    (sum, t) => ({
      inputTokens: sum.inputTokens + t.inputTokens,
      outputTokens: sum.outputTokens + t.outputTokens,
      cacheReadTokens: sum.cacheReadTokens + t.cacheReadTokens,
      cacheWriteTokens: sum.cacheWriteTokens + t.cacheWriteTokens,
    }),
    { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }
  );

  const productNames = new Map((productData ?? []).map((p) => [p.slug as string, p.name_en as string]));
  const sales = (salesData ?? []) as unknown as SaleRow[];
  const liveRevenue = sales
    .filter((sale) => sale.orders?.status !== "cancelled")
    .reduce((sum, sale) => sum + Number(sale.revenue), 0);

  return (
    <div className="max-w-3xl">
      <Link href="/admin/chats" className="font-body text-sm text-cloud/60 hover:text-cloud">
        ← AI Chats
      </Link>
      <h1 className="mt-2 font-body text-2xl font-bold text-cloud">Conversation</h1>
      <p className="mt-1 font-body text-sm text-cloud/60">
        {who} · started {new Date(conversation.created_at).toLocaleString("en-GB", { timeZone: "Asia/Amman" })} ·{" "}
        {messages.length} messages · {conversation.locale.toUpperCase()}
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <AdminCard>
          <p className="font-body text-xs uppercase tracking-wide text-cloud/50">Tokens</p>
          <p className="mt-1 font-body text-2xl font-bold text-cloud">{formatTokens(totalTokens(totals))}</p>
          <p className="mt-1 font-body text-xs text-cloud/50">
            {formatTokens(totals.inputTokens)} in · {formatTokens(totals.outputTokens)} out ·{" "}
            {formatTokens(totals.cacheReadTokens + totals.cacheWriteTokens)} cache
          </p>
        </AdminCard>
        <AdminCard>
          <p className="font-body text-xs uppercase tracking-wide text-cloud/50">Est. API cost</p>
          <p className="mt-1 font-body text-2xl font-bold text-cloud">{formatUsd(estimateCostUsd(totals))}</p>
          <p className="mt-1 font-body text-xs text-cloud/50">At Claude Sonnet 5.5 list prices (chats before 30 Nov 2026 ran on Opus 5.5, about 2× this)</p>
        </AdminCard>
        <AdminCard>
          <p className="font-body text-xs uppercase tracking-wide text-cloud/50">Sales from this chat</p>
          <p className="mt-1 font-body text-2xl font-bold text-cloud">{liveRevenue.toFixed(2)} JOD</p>
          <p className="mt-1 font-body text-xs text-cloud/50">
            {new Set(sales.map((s) => s.order_id)).size} orders · excludes cancelled
          </p>
        </AdminCard>
      </div>

      {sales.length > 0 && (
        <AdminCard className="mt-6">
          <h2 className="font-body text-sm font-semibold text-cloud">Added to cart from this chat and bought</h2>
          <ul className="mt-3 divide-y divide-cloud/10 font-body text-sm">
            {sales.map((sale) => {
              const status = sale.orders?.status;
              return (
                <li key={`${sale.order_id}-${sale.product_slug}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                  <span className="text-cloud/90">
                    {productNames.get(sale.product_slug) ?? sale.product_slug} ×{sale.quantity}
                  </span>
                  <span className="font-semibold text-cloud">{Number(sale.revenue).toFixed(2)} JOD</span>
                  {status && isOrderStatus(status) && (
                    <span className={cn("rounded-full px-2 py-0.5 text-xs", ORDER_STATUS_CLASSES[status])}>
                      {ORDER_STATUS_LABELS[status]}
                    </span>
                  )}
                  <Link href={`/admin/orders/${sale.order_id}`} className="ms-auto text-marigold hover:underline">
                    Order · {new Date(sale.created_at).toLocaleDateString("en-GB", { timeZone: "Asia/Amman" })}
                  </Link>
                </li>
              );
            })}
          </ul>
        </AdminCard>
      )}

      <AdminCard className="mt-6 flex flex-col gap-4">
        {messages.length === 0 && <p className="font-body text-sm text-cloud/60">No messages.</p>}
        {messages.map((message) => {
          const tokens = tokensById.get(message.id);
          const used = tokens ? totalTokens(tokens) : 0;
          return (
            <div
              key={message.id}
              className={cn(
                "rounded-2xl px-4 py-3",
                message.role === "user" ? "bg-marigold/10" : "bg-cloud/5 ring-1 ring-cloud/10"
              )}
            >
              <div className="flex items-center justify-between gap-4 font-body text-xs text-cloud/50">
                <span className="font-semibold uppercase tracking-wide">
                  {message.role === "user" ? "Customer" : "Assistant"}
                </span>
                <span>{new Date(message.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Amman" })}</span>
              </div>
              {message.imageUrls.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {message.imageUrls.map((url) => (
                    <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from the private bucket */}
                      <img src={url} alt="Customer photo" className="size-32 rounded-xl object-cover" />
                    </a>
                  ))}
                </div>
              )}
              {message.content && (
                <div className="mt-2 break-words font-body text-sm text-cloud/90">
                  {/* Per-line dir="auto": Arabic lines right-to-left, English left-to-right. */}
                  {message.content.split("\n").map((line, index) =>
                    line.trim() ? (
                      <p key={index} dir="auto" className="whitespace-pre-wrap text-start">
                        {line}
                      </p>
                    ) : (
                      <div key={index} className="h-3" aria-hidden="true" />
                    )
                  )}
                </div>
              )}
              {message.products.length > 0 && (
                <p className="mt-2 font-body text-xs text-cloud/60">
                  Product cards shown:{" "}
                  {message.products.map((product, index) => (
                    <span key={product.slug}>
                      {index > 0 && ", "}
                      <Link href={`/en/product/${product.slug}`} className="text-marigold hover:underline" target="_blank">
                        {product.name.en}
                      </Link>
                    </span>
                  ))}
                </p>
              )}
              {tokens && used > 0 && (
                <p className="mt-2 font-body text-[11px] text-cloud/40">
                  {formatTokens(used)} tokens ({formatTokens(tokens.inputTokens)} in · {formatTokens(tokens.outputTokens)}{" "}
                  out · {formatTokens(tokens.cacheReadTokens)} cache read ·{" "}
                  {formatTokens(tokens.cacheWriteTokens)} cache write) · ≈ {formatUsd(estimateCostUsd(tokens))}
                </p>
              )}
            </div>
          );
        })}
      </AdminCard>
    </div>
  );
}
