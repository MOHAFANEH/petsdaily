import "server-only";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Who is chatting: a logged-in customer (Supabase session) or a guest
// identified by a random id in an httpOnly SESSION cookie (no Max-Age), so
// a guest's chat survives page loads but ends when the browser closes —
// exactly "persists in the browser session only". The id is 122 bits of
// randomness and never readable from JS, so it can't be guessed or stolen
// by page scripts.
export const GUEST_COOKIE = "pd_chat_guest";
const GUEST_ID_RE = /^[0-9a-f-]{36}$/;

export type ChatIdentity =
  | { kind: "user"; userId: string; key: string }
  | { kind: "guest"; guestId: string; key: string; isNew: boolean };

export async function resolveChatIdentity(request: NextRequest): Promise<ChatIdentity> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) return { kind: "user", userId: user.id, key: `user:${user.id}` };

  const existing = request.cookies.get(GUEST_COOKIE)?.value;
  if (existing && GUEST_ID_RE.test(existing)) {
    return { kind: "guest", guestId: existing, key: `guest:${existing}`, isNew: false };
  }
  const guestId = crypto.randomUUID();
  return { kind: "guest", guestId, key: `guest:${guestId}`, isNew: true };
}

export function guestCookieHeader(guestId: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${GUEST_COOKIE}=${guestId}; Path=/; HttpOnly; SameSite=Lax${secure}`;
}

// Storage folder for this identity's photos. A customer's folder is their
// auth uid so the storage RLS policy (foldername[1] = auth.uid()) matches.
export function imageFolder(identity: ChatIdentity): string {
  return identity.kind === "user" ? identity.userId : `guest/${identity.guestId}`;
}
