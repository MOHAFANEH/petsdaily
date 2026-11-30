import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminCard } from "@/components/admin/AdminUI";
import { getSiteSettings } from "@/lib/site-settings";
import { countUserMessagesSince, startOfAmmanDay } from "@/lib/chat/store";
import { customerLabels } from "@/lib/admin/chat-admin";
import { CHAT_SALE_WINDOW_DAYS } from "@/lib/chat/attribution";
import { estimateCostUsd, formatTokens, formatUsd, tokensFromRow, totalTokens } from "@/lib/chat/pricing";

interface ConversationListRow {
  id: string;
  user_id: string | null;
  guest_session_id: string | null;
  locale: string;
  created_at: string;
  updated_at: string;
}

interface ConversationStatsRow {
  conversation_id: string;
  message_count: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
  sale_order_count: number;
  sale_revenue: number | string;
}

const EMPTY_TOKENS = { input_tokens: 0, output_tokens: 0, cache_read_tokens: 0, cache_write_tokens: 0 };

export default async function AdminChatsPage() {
  const admin = createAdminClient();
  const now = new Date();
  const monthStart = startOfAmmanDay(now, "month");

  const [settings, today, month, monthUsage, monthSales, { data }] = await Promise.all([
    getSiteSettings(admin),
    countUserMessagesSince(admin, startOfAmmanDay(now)),
    countUserMessagesSince(admin, monthStart),
    admin.rpc("chat_usage_since", { since: monthStart }).single(),
    admin.rpc("chat_sales_since", { since: monthStart }).single(),
    admin
      .from("chat_conversations")
      .select("id, user_id, guest_session_id, locale, created_at, updated_at")
      .order("updated_at", { ascending: false })
      .limit(100),
  ]);

  const conversations = (data ?? []) as ConversationListRow[];
  const [labels, { data: statsData }] = await Promise.all([
    customerLabels(
      admin,
      conversations.map((c) => c.user_id).filter((id): id is string => Boolean(id))
    ),
    conversations.length
      ? admin
          .from("chat_conversation_stats")
          .select("*")
          .in("conversation_id", conversations.map((c) => c.id))
      : Promise.resolve({ data: [] }),
  ]);
  const statsById = new Map(
    ((statsData ?? []) as ConversationStatsRow[]).map((row) => [row.conversation_id, row])
  );

  const monthTokens = tokensFromRow((monthUsage.data as typeof EMPTY_TOKENS | null) ?? EMPTY_TOKENS);
  const sales = monthSales.data as { order_count: number; item_count: number; revenue: number | string } | null;

  const stats = [
    { label: "Customer messages today", value: String(today), hint: `Daily cap: ${settings.aiChatDailyCap}` },
    { label: "Customer messages this month", value: String(month) },
    {
      label: "Tokens this month",
      value: formatTokens(totalTokens(monthTokens)),
      hint: `≈ ${formatUsd(estimateCostUsd(monthTokens))} estimated API cost`,
    },
    {
      label: "Chat sales this month",
      value: `${Number(sales?.revenue ?? 0).toFixed(2)} JOD`,
      hint: `${sales?.order_count ?? 0} orders · ${sales?.item_count ?? 0} items · excludes cancelled`,
    },
    {
      label: "Assistant",
      value: settings.aiChatEnabled ? "On" : "Off",
      hint: process.env.ANTHROPIC_API_KEY ? "API key set" : "API key missing",
    },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-body text-2xl font-bold text-cloud">AI Chats</h1>
          <p className="mt-1 font-body text-sm text-cloud/60">
            Conversations with the storefront pet assistant. Days follow Amman time. A chat sale is a
            product the customer added to their cart from a chat product card and then ordered within{" "}
            {CHAT_SALE_WINDOW_DAYS} days.
          </p>
        </div>
        <Link
          href="/admin/settings"
          className="rounded-full border border-cloud/20 px-4 py-2 font-body text-sm text-cloud/80 hover:bg-cloud/5"
        >
          Assistant settings
        </Link>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((stat) => (
          <AdminCard key={stat.label}>
            <p className="font-body text-xs uppercase tracking-wide text-cloud/50">{stat.label}</p>
            <p className="mt-1 font-body text-2xl font-bold text-cloud">{stat.value}</p>
            {stat.hint && <p className="mt-1 font-body text-xs text-cloud/50">{stat.hint}</p>}
          </AdminCard>
        ))}
      </div>

      <AdminCard className="mt-6 overflow-x-auto">
        {conversations.length === 0 ? (
          <p className="font-body text-sm text-cloud/60">No conversations yet.</p>
        ) : (
          <table className="w-full min-w-[760px] font-body text-sm">
            <thead>
              <tr className="text-start text-xs uppercase tracking-wide text-cloud/50">
                <th className="pb-3 text-start font-medium">Last activity</th>
                <th className="pb-3 text-start font-medium">Customer</th>
                <th className="pb-3 text-start font-medium">Language</th>
                <th className="pb-3 text-end font-medium">Messages</th>
                <th className="pb-3 text-end font-medium">Tokens</th>
                <th className="pb-3 text-end font-medium">Est. cost</th>
                <th className="pb-3 text-end font-medium">Sales</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cloud/10">
              {conversations.map((conversation) => {
                const row = statsById.get(conversation.id);
                const tokens = tokensFromRow(row ?? EMPTY_TOKENS);
                const revenue = Number(row?.sale_revenue ?? 0);
                return (
                  <tr key={conversation.id} className="text-cloud/80">
                    <td className="py-3">
                      <Link href={`/admin/chats/${conversation.id}`} className="text-marigold hover:underline">
                        {new Date(conversation.updated_at).toLocaleString("en-GB", { timeZone: "Asia/Amman" })}
                      </Link>
                    </td>
                    <td className="py-3">
                      {conversation.user_id ? (
                        labels.get(conversation.user_id)
                      ) : (
                        <span className="rounded-full bg-cloud/10 px-2 py-0.5 text-xs text-cloud/60">Guest</span>
                      )}
                    </td>
                    <td className="py-3 uppercase">{conversation.locale}</td>
                    <td className="py-3 text-end">{row?.message_count ?? 0}</td>
                    <td className="py-3 text-end">{formatTokens(totalTokens(tokens))}</td>
                    <td className="py-3 text-end">{formatUsd(estimateCostUsd(tokens))}</td>
                    <td className="py-3 text-end">
                      {revenue > 0 ? (
                        <span className="rounded-full bg-marigold/15 px-2 py-0.5 text-xs font-semibold text-marigold">
                          {revenue.toFixed(2)} JOD
                        </span>
                      ) : (
                        <span className="text-cloud/40">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </AdminCard>
    </div>
  );
}
