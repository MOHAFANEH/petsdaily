import "server-only";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

// In-memory fixed-window limiter. Deliberately simple, with one important
// caveat: state lives in this process, so on a multi-instance/serverless
// deploy each instance gets its own counter and the effective limit is
// (limit × instances). That's fine for the demo and for a single always-on
// container; before real launch this should move to a shared store
// (Upstash Redis / @vercel/kv) — swap the two functions below, nothing else
// needs to change.
//
// This only protects endpoints WE serve. Anything the browser sends straight
// to Supabase (password login, password-reset email) never reaches this
// process and must be limited via Supabase's own Auth rate limits in the
// dashboard — see README.

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

// Keep the map from growing without bound on a long-lived process.
function sweep(now: number) {
  if (buckets.size < 5000) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  bucket.count += 1;
  const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  if (bucket.count > limit) {
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }
  return { allowed: true, remaining: limit - bucket.count, retryAfterSeconds };
}

// Convenience wrapper for route handlers: returns a 429 response to return
// early, or null when the caller may proceed.
export function enforceRateLimit(
  request: NextRequest,
  action: string,
  limit: number,
  windowMs: number,
  extraKey?: string
): NextResponse | null {
  const key = `${action}:${clientIp(request)}${extraKey ? `:${extraKey}` : ""}`;
  const result = rateLimit(key, limit, windowMs);
  if (result.allowed) return null;

  return NextResponse.json(
    { error: "Too many attempts. Please wait and try again." },
    { status: 429, headers: { "Retry-After": String(result.retryAfterSeconds) } }
  );
}
