import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminCard } from "@/components/admin/AdminUI";
import { getSiteSettings } from "@/lib/site-settings";
import { countUserMessagesSince, startOfAmmanDay } from "@/lib/chat/store";
import { customerLabels } from "@/lib/admin/chat-admin";

interface ConversationListRow {
  id: string;
  user_id: string | null;
  guest_session_id: string | null;
  locale: string;
  created_at: string;
  updated_at: string;
  chat_messages: { count: number }[];
}

export default async function AdminChatsPage() {
  const admin = createAdminClient();
  const now = new Date();

  const [settings, today, month, { data }] = await Promise.all([
    getSiteSettings(admin),
    countUserMessagesSince(admin, startOfAmmanDay(now)),
    countUserMessagesSince(admin, startOfAmmanDay(now, "month")),
    admin
      .from("chat_conversations")
      .select("id, user_id, guest_session_id, locale, created_at, updated_at, chat_messages(count)")
      .order("updated_at", { ascending: false })
      .limit(100),
  ]);

  const conversations = (data ?? []) as ConversationListRow[];
  const labels = await customerLabels(
    admin,
    conversations.map((c) => c.user_id).filter((id): id is string => Boolean(id))
  );

  const stats = [
    { label: "Customer messages today", value: today, hint: `Daily cap: ${settings.aiChatDailyCap}` },
    { label: "Customer messages this month", value: month },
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
            Conversations with the storefront pet assistant. Days follow Amman time.
          </p>
        </div>
        <Link
          href="/admin/settings"
          className="rounded-full border border-cloud/20 px-4 py-2 font-body text-sm text-cloud/80 hover:bg-cloud/5"
        >
          Assistant settings
        </Link>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {stats.map((stat) => (
          <AdminCard key={stat.label}>
            <p className="font-body text-xs uppercase tracking-wide text-cloud/50">{stat.label}</p>
            <p className="mt-1 font-body text-2xl font-bold text-cloud">{stat.value}</p>
            {stat.hint && <p className="mt-1 font-body text-xs text-cloud/50">{stat.hint}</p>}
          </AdminCard>
        ))}
      </div>

      <AdminCard className="mt-6">
        {conversations.length === 0 ? (
          <p className="font-body text-sm text-cloud/60">No conversations yet.</p>
        ) : (
          <table className="w-full min-w-[560px] font-body text-sm">
            <thead>
              <tr className="text-start text-xs uppercase tracking-wide text-cloud/50">
                <th className="pb-3 text-start font-medium">Last activity</th>
                <th className="pb-3 text-start font-medium">Customer</th>
                <th className="pb-3 text-start font-medium">Language</th>
                <th className="pb-3 text-end font-medium">Messages</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cloud/10">
              {conversations.map((conversation) => (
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
                  <td className="py-3 text-end">{conversation.chat_messages[0]?.count ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </AdminCard>
    </div>
  );
}
