import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminCard } from "@/components/admin/AdminUI";
import { historyForAdmin } from "@/lib/chat/store";
import { customerLabels } from "@/lib/admin/chat-admin";
import { cn } from "@/lib/utils";

const UUID_RE = /^[0-9a-f-]{36}$/i;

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
  const [messages, labels] = await Promise.all([
    historyForAdmin(admin, id),
    customerLabels(admin, conversation.user_id ? [conversation.user_id] : []),
  ]);
  const who = conversation.user_id ? labels.get(conversation.user_id) : "Guest";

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

      <AdminCard className="mt-6 flex flex-col gap-4">
        {messages.length === 0 && <p className="font-body text-sm text-cloud/60">No messages.</p>}
        {messages.map((message) => (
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
          </div>
        ))}
      </AdminCard>
    </div>
  );
}
