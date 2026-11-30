import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import type Anthropic from "@anthropic-ai/sdk";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSiteSettings } from "@/lib/site-settings";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { guestCookieHeader, resolveChatIdentity, type ChatIdentity } from "@/lib/chat/identity";
import { isAssistantConfigured, runAssistantTurn } from "@/lib/chat/assistant";
import {
  countUserMessagesSince,
  createConversation,
  findConversation,
  historyForDisplay,
  historyForModel,
  insertMessage,
  latestConversation,
  signImagePaths,
  startOfAmmanDay,
  uploadImages,
  validateImage,
  type ValidatedImage,
} from "@/lib/chat/store";
import {
  CHAT_MAX_IMAGES,
  CHAT_MAX_MESSAGE_CHARS,
  type ChatErrorCode,
  type ChatStreamEvent,
} from "@/lib/chat/shared";

// A reply with a product search can take a little while; don't let the
// platform's default function timeout cut the stream off.
export const maxDuration = 60;

const HOUR_MS = 60 * 60 * 1000;
const PER_IDENTITY_PER_HOUR = 20;
// Looser per-IP limit: several customers can share one IP (offices, mobile
// carrier NAT), but one IP minting fresh guest cookies can't go unlimited.
const PER_IP_PER_HOUR = 40;

function withGuestCookie(response: Response, identity: ChatIdentity): Response {
  if (identity.kind === "guest" && identity.isNew) {
    response.headers.append("Set-Cookie", guestCookieHeader(identity.guestId));
  }
  return response;
}

function fail(code: ChatErrorCode, status: number, identity?: ChatIdentity, retryAfter?: number) {
  const response = NextResponse.json({ error: code }, { status });
  if (retryAfter) response.headers.set("Retry-After", String(retryAfter));
  return identity ? withGuestCookie(response, identity) : response;
}

// GET /api/chat[?conversationId=…] — the caller's conversation (latest one
// by default) with signed image URLs and live product cards.
export async function GET(request: NextRequest) {
  const identity = await resolveChatIdentity(request);
  const admin = createAdminClient();
  const settings = await getSiteSettings(admin);
  const enabled = settings.aiChatEnabled && isAssistantConfigured();

  const requestedId = request.nextUrl.searchParams.get("conversationId");
  const conversation = requestedId
    ? await findConversation(admin, identity, requestedId)
    : await latestConversation(admin, identity);

  if (requestedId && !conversation) return fail("not_found", 404, identity);

  const messages = conversation ? await historyForDisplay(admin, identity, conversation.id) : [];
  return withGuestCookie(
    NextResponse.json({
      enabled,
      guest: identity.kind === "guest",
      conversationId: conversation?.id ?? null,
      messages,
    }),
    identity
  );
}

// POST /api/chat (multipart): message, locale, conversationId?, images[] —
// streams the reply back as newline-delimited JSON (see ChatStreamEvent).
export async function POST(request: NextRequest) {
  const identity = await resolveChatIdentity(request);
  const admin = createAdminClient();

  // 1. Kill switch, key present, global daily cap.
  const settings = await getSiteSettings(admin);
  if (!settings.aiChatEnabled) return fail("disabled", 503, identity);
  if (!isAssistantConfigured()) return fail("unavailable", 503, identity);
  const usedToday = await countUserMessagesSince(admin, startOfAmmanDay());
  if (usedToday >= settings.aiChatDailyCap) return fail("daily_cap", 503, identity);

  // 2. Rate limits, before any parsing or upload work.
  const perIdentity = rateLimit(`chat:${identity.key}`, PER_IDENTITY_PER_HOUR, HOUR_MS);
  const perIp = rateLimit(`chat-ip:${clientIp(request)}`, PER_IP_PER_HOUR, HOUR_MS);
  if (!perIdentity.allowed || !perIp.allowed) {
    const retryAfter = Math.max(perIdentity.retryAfterSeconds, perIp.retryAfterSeconds);
    return fail("rate_limited", 429, identity, retryAfter);
  }

  // 3. Validate input.
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("empty", 400, identity);
  }
  const text = String(form.get("message") ?? "").trim();
  const locale = form.get("locale") === "ar" ? "ar" : "en";
  const requestedId = form.get("conversationId");
  const files = form.getAll("images").filter((value): value is File => value instanceof File && value.size > 0);

  if (text.length > CHAT_MAX_MESSAGE_CHARS) return fail("too_long", 400, identity);
  if (files.length > CHAT_MAX_IMAGES) return fail("too_many_images", 400, identity);
  if (!text && files.length === 0) return fail("empty", 400, identity);

  const images: ValidatedImage[] = [];
  for (const file of files) {
    const result = await validateImage(file);
    if ("error" in result) return fail(result.error, 400, identity);
    images.push(result.image);
  }

  // 4. Conversation (must be the caller's own) and the stored user message.
  let conversation;
  if (typeof requestedId === "string" && requestedId) {
    conversation = await findConversation(admin, identity, requestedId);
    if (!conversation) return fail("not_found", 404, identity);
  } else {
    conversation = await createConversation(admin, identity, locale);
  }

  let imagePaths: string[];
  let userMessageId: string;
  try {
    imagePaths = await uploadImages(admin, identity, conversation.id, images);
    userMessageId = await insertMessage(admin, conversation.id, {
      role: "user",
      content: text,
      imagePaths,
    });
  } catch (error) {
    console.error("[chat] saving user message failed", error);
    return fail("unavailable", 500, identity);
  }

  // 5. Build the model input: recent history as text, with this message's
  // photos attached as real images.
  const history = await historyForModel(admin, conversation.id);
  const current = history[history.length - 1];
  if (current?.role === "user" && images.length > 0) {
    const blocks: Anthropic.Beta.BetaContentBlockParam[] = images.map((image) => ({
      type: "image",
      source: { type: "base64", media_type: image.mediaType, data: image.bytes.toString("base64") },
    }));
    blocks.push({ type: "text", text: text || "(The customer sent photo(s) without a message.)" });
    history[history.length - 1] = { role: "user", content: blocks };
  }

  const imageUrls = await signImagePaths(admin, imagePaths);
  const conversationId = conversation.id;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (event: ChatStreamEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          closed = true; // client went away; keep generating so we can save
        }
      };

      send({ type: "start", conversationId, userMessageId, imageUrls });

      let text = "";
      let productSlugs: string[] = [];
      let failed = false;
      try {
        const result = await runAssistantTurn(admin, history, send, request.signal);
        text = result.text;
        productSlugs = result.productSlugs;
        if (!result.complete && !text) failed = true;
      } catch (error) {
        if (!request.signal.aborted) console.error("[chat] assistant turn failed", error);
        failed = true;
      }

      if (text || productSlugs.length) {
        try {
          const messageId = await insertMessage(admin, conversationId, {
            role: "assistant",
            content: text,
            productSlugs,
          });
          if (!failed) send({ type: "done", messageId });
        } catch (error) {
          console.error("[chat] saving assistant message failed", error);
        }
      }
      if (failed) send({ type: "error", code: "unavailable" });

      if (!closed) controller.close();
    },
  });

  return withGuestCookie(
    new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    }),
    identity
  );
}
