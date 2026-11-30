import "server-only";
import { createClient } from "@/lib/supabase/server";

// The assistant is for logged-in customers only: the caller's Supabase
// session is their identity, and guests (no session) are turned away by
// /api/chat with "login_required". Older guest conversations from before
// this rule stay in the database and remain visible in the admin panel.
export interface ChatIdentity {
  userId: string;
  // Rate-limit key.
  key: string;
}

export async function resolveChatIdentity(): Promise<ChatIdentity | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { userId: user.id, key: `user:${user.id}` } : null;
}

// Storage folder for this customer's photos: their auth uid, so the storage
// RLS policy (foldername[1] = auth.uid()) matches.
export function imageFolder(identity: ChatIdentity): string {
  return identity.userId;
}
