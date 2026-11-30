// Limits and wire types shared by the chat widget (client) and /api/chat
// (server). No "server-only" here — the client validates against the same
// numbers before uploading, and the server re-checks everything.

export const CHAT_MAX_MESSAGE_CHARS = 2000;
export const CHAT_MAX_IMAGES = 3;
export const CHAT_MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const CHAT_ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export type ChatImageType = (typeof CHAT_ALLOWED_IMAGE_TYPES)[number];

export function isAllowedImageType(type: string): type is ChatImageType {
  return (CHAT_ALLOWED_IMAGE_TYPES as readonly string[]).includes(type);
}

// A product as the chat renders it. Always built server-side from the live
// products table (active + in stock), never from model output.
export interface ChatProduct {
  slug: string;
  name: { en: string; ar: string };
  price: number;
  discountPrice: number | null;
  imageUrl: string | null;
}

export interface ChatHistoryMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  imageUrls: string[];
  products: ChatProduct[];
  createdAt: string;
}

// Machine-readable error codes; the widget maps each to a localized,
// friendly sentence (dictionary key chat.errors.<code>).
export type ChatErrorCode =
  | "disabled"
  | "login_required"
  | "daily_cap"
  | "rate_limited"
  | "too_long"
  | "too_many_images"
  | "bad_image_type"
  | "image_too_large"
  | "empty"
  | "not_found"
  | "unavailable";

// /api/chat POST streams newline-delimited JSON, one event per line.
export type ChatStreamEvent =
  | { type: "start"; conversationId: string; userMessageId: string; imageUrls: string[] }
  | { type: "text"; text: string }
  // Replaces the reply text shown so far: sent when text the model wrote
  // right before a product search is dropped (working notes, not the answer).
  | { type: "reset"; text: string }
  | { type: "products"; products: ChatProduct[] }
  | { type: "done"; messageId: string }
  | { type: "error"; code: ChatErrorCode };
