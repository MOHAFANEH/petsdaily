import type { NextConfig } from "next";

// The storefront talks to Supabase directly from the browser (auth, cart,
// account profile) and loads product images from Supabase Storage, so the
// project's own origin has to be allow-listed rather than hard-coded here.
const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
  : "";

// script-src/style-src need 'unsafe-inline': the App Router emits inline
// hydration/streaming scripts, and a few components use inline style props
// (e.g. the dashboard chart's bar heights). Tightening these to nonces means
// generating a per-request nonce in proxy.ts, which forces every currently
// static page to render dynamically — worth doing before real launch, not
// worth the regression risk right now. The directives that block the
// highest-value attacks (framing, base-tag hijacking, plugin content,
// off-origin form posts) are strict regardless.
//
// 'unsafe-eval' is added in development only: React's dev build uses eval()
// to rebuild server-component call stacks for the error overlay. Production
// React never calls eval(), so the deployed policy stays without it.
const isDev = process.env.NODE_ENV === "development";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabaseOrigin}`.trim(),
  "font-src 'self' data:",
  `connect-src 'self' ${supabaseOrigin}`.trim(),
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  // Only meaningful over HTTPS; inert on localhost, correct once deployed
  // behind Vercel's TLS.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
