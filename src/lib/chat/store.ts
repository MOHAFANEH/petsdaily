import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { productsForSlugs } from "@/lib/chat/products";
import { imageFolder, type ChatIdentity } from "@/lib/chat/identity";
import type { ChatUsage } from "@/lib/chat/assistant";
import {
  CHAT_MAX_IMAGE_BYTES,
  isAllowedImageType,
  type ChatErrorCode,
  type ChatHistoryMessage,
  type ChatImageType,
  type ChatProduct,
} from "@/lib/chat/shared";

export const CHAT_BUCKET = "chat-images";
const SIGNED_URL_SECONDS = 10 * 60;
// Messages sent to the model per turn (cost control). Older messages stay
// in the database and in the customer's visible history.
export const HISTORY_FOR_MODEL = 20;

export interface ConversationRow {
  id: string;
  user_id: string | null;
  guest_session_id: string | null;
}

interface MessageRow {
  id: string;
  role: "user" | "assistant";
  content: string;
  image_paths: string[];
  product_slugs: string[];
  created_at: string;
}

const MESSAGE_COLUMNS = "id, role, content, image_paths, product_slugs, created_at";

// ---------- ownership ----------

function ownedBy(row: ConversationRow, identity: ChatIdentity): boolean {
  return row.user_id === identity.userId;
}

// Customers read through their own session, so RLS is what scopes the
// query (the chat is for logged-in customers only).
async function readerFor(): Promise<SupabaseClient> {
  return await createClient();
}

export async function findConversation(
  identity: ChatIdentity,
  conversationId: string
): Promise<ConversationRow | null> {
  const reader = await readerFor();
  const { data } = await reader
    .from("chat_conversations")
    .select("id, user_id, guest_session_id")
    .eq("id", conversationId)
    .maybeSingle();
  // Belt and braces: RLS already hides other customers' rows.
  return data && ownedBy(data, identity) ? data : null;
}

export async function latestConversation(identity: ChatIdentity): Promise<ConversationRow | null> {
  const reader = await readerFor();
  const { data } = await reader
    .from("chat_conversations")
    .select("id, user_id, guest_session_id")
    .eq("user_id", identity.userId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data && ownedBy(data, identity) ? data : null;
}

export async function createConversation(
  admin: SupabaseClient,
  identity: ChatIdentity,
  locale: string
): Promise<ConversationRow> {
  const { data, error } = await admin
    .from("chat_conversations")
    .insert({ user_id: identity.userId, guest_session_id: null, locale })
    .select("id, user_id, guest_session_id")
    .single();
  if (error || !data) throw new Error(`Could not create conversation: ${error?.message}`);
  return data;
}

// ---------- messages ----------

export async function insertMessage(
  admin: SupabaseClient,
  conversationId: string,
  message: {
    role: "user" | "assistant";
    content: string;
    imagePaths?: string[];
    productSlugs?: string[];
    usage?: ChatUsage;
  }
): Promise<string> {
  const { data, error } = await admin
    .from("chat_messages")
    .insert({
      conversation_id: conversationId,
      role: message.role,
      content: message.content,
      image_paths: message.imagePaths ?? [],
      product_slugs: message.productSlugs ?? [],
      ...(message.usage ? usageColumns(message.usage) : {}),
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(`Could not save message: ${error?.message}`);
  await admin
    .from("chat_conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId);
  return data.id;
}

function usageColumns(usage: ChatUsage) {
  return {
    input_tokens: usage.inputTokens,
    output_tokens: usage.outputTokens,
    cache_read_tokens: usage.cacheReadTokens,
    cache_write_tokens: usage.cacheWriteTokens,
  };
}

// For a turn that failed before producing anything to save: the tokens it
// spent are booked on the customer's message instead.
export async function recordUsage(admin: SupabaseClient, messageId: string, usage: ChatUsage) {
  const { error } = await admin.from("chat_messages").update(usageColumns(usage)).eq("id", messageId);
  if (error) throw new Error(error.message);
}

async function loadMessageRows(
  reader: SupabaseClient,
  conversationId: string,
  limit: number
): Promise<MessageRow[]> {
  // Newest N, then flipped back to chronological order.
  const { data } = await reader
    .from("chat_messages")
    .select(MESSAGE_COLUMNS)
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return ((data ?? []) as MessageRow[]).reverse();
}

export async function signImagePaths(admin: SupabaseClient, paths: string[]): Promise<string[]> {
  if (paths.length === 0) return [];
  const { data } = await admin.storage.from(CHAT_BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS);
  return (data ?? []).map((entry) => entry.signedUrl).filter((url): url is string => Boolean(url));
}

async function rowsToHistory(
  admin: SupabaseClient,
  rows: MessageRow[]
): Promise<ChatHistoryMessage[]> {
  const allSlugs = [...new Set(rows.flatMap((row) => row.product_slugs))];
  const cards = await productsForSlugs(admin, allSlugs);
  const cardBySlug = new Map(cards.map((card) => [card.slug, card]));

  return Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      role: row.role,
      content: row.content,
      imageUrls: await signImagePaths(admin, row.image_paths),
      products: row.product_slugs
        .map((slug) => cardBySlug.get(slug))
        .filter((card): card is ChatProduct => Boolean(card)),
      createdAt: row.created_at,
    }))
  );
}

// What the widget shows. Caller has already verified ownership.
export async function historyForDisplay(
  admin: SupabaseClient,
  conversationId: string,
  limit = 100
): Promise<ChatHistoryMessage[]> {
  const reader = await readerFor();
  return rowsToHistory(admin, await loadMessageRows(reader, conversationId, limit));
}

// Admin view: service role, no identity.
export async function historyForAdmin(
  admin: SupabaseClient,
  conversationId: string
): Promise<ChatHistoryMessage[]> {
  return rowsToHistory(admin, await loadMessageRows(admin, conversationId, 1000));
}

// What the model sees: the last HISTORY_FOR_MODEL messages as text. Photos
// are sent as real images only for the message being answered (attached by
// the caller); earlier photos become a short note so a long conversation
// doesn't re-bill every image on every turn.
export async function historyForModel(
  admin: SupabaseClient,
  conversationId: string
): Promise<Anthropic.Beta.BetaMessageParam[]> {
  const rows = await loadMessageRows(admin, conversationId, HISTORY_FOR_MODEL);
  const messages: Anthropic.Beta.BetaMessageParam[] = rows.map((row) => {
    let content = row.content;
    if (row.role === "user" && row.image_paths.length > 0) {
      content += `\n[The customer attached ${row.image_paths.length} photo(s) to this message earlier.]`;
    }
    if (row.role === "assistant" && row.product_slugs.length > 0) {
      content += `\n[Product cards shown: ${row.product_slugs.join(", ")}]`;
    }
    return { role: row.role, content: content.trim() || "(no text)" };
  });
  // The API requires the first message to be from the user.
  while (messages.length > 0 && messages[0].role !== "user") messages.shift();
  return messages;
}

// ---------- images ----------

export interface ValidatedImage {
  bytes: Buffer;
  mediaType: ChatImageType;
}

// Checks the declared type, the size, AND the file's magic bytes, so a
// renamed .exe or SVG can't slip through as "image/png".
function sniffImageType(bytes: Buffer): ChatImageType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  if (bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    return "image/webp";
  }
  return null;
}

export async function validateImage(
  file: File
): Promise<{ image: ValidatedImage } | { error: ChatErrorCode }> {
  if (!isAllowedImageType(file.type)) return { error: "bad_image_type" };
  if (file.size > CHAT_MAX_IMAGE_BYTES) return { error: "image_too_large" };
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length > CHAT_MAX_IMAGE_BYTES) return { error: "image_too_large" };
  const sniffed = sniffImageType(bytes);
  if (!sniffed) return { error: "bad_image_type" };
  return { image: { bytes, mediaType: sniffed } };
}

export async function uploadImages(
  admin: SupabaseClient,
  identity: ChatIdentity,
  conversationId: string,
  images: ValidatedImage[]
): Promise<string[]> {
  const folder = imageFolder(identity);
  const paths: string[] = [];
  for (const image of images) {
    const extension = image.mediaType.split("/")[1].replace("jpeg", "jpg");
    const path = `${folder}/${conversationId}/${crypto.randomUUID()}.${extension}`;
    const { error } = await admin.storage
      .from(CHAT_BUCKET)
      .upload(path, image.bytes, { contentType: image.mediaType, upsert: false });
    if (error) throw new Error(`Image upload failed: ${error.message}`);
    paths.push(path);
  }
  return paths;
}

// ---------- usage ----------

// Midnight in Amman, as an ISO timestamp. The daily cap and the admin
// "today" figure both follow the shop's local day, not UTC.
export function startOfAmmanDay(date = new Date(), unit: "day" | "month" = "day"): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Amman",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZoneName: "longOffset",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value])
  );
  const offset = (parts.timeZoneName as string).replace("GMT", "") || "+00:00";
  const day = unit === "month" ? "01" : parts.day;
  return new Date(`${parts.year}-${parts.month}-${day}T00:00:00${offset}`).toISOString();
}

export async function countUserMessagesSince(admin: SupabaseClient, sinceIso: string): Promise<number> {
  const { count } = await admin
    .from("chat_messages")
    .select("id", { count: "exact", head: true })
    .eq("role", "user")
    .gte("created_at", sinceIso);
  return count ?? 0;
}
