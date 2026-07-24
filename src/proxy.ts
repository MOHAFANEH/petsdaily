import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { defaultLocale, isLocale, locales } from "@/lib/i18n";

function preferredLocale(request: NextRequest) {
  const header = request.headers.get("accept-language");
  if (!header) return defaultLocale;

  const preferred = header
    .split(",")
    .map((part) => part.split(";")[0].trim().toLowerCase());

  for (const lang of preferred) {
    const short = lang.split("-")[0];
    if (isLocale(short)) return short;
  }

  return defaultLocale;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const hasLocale = locales.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`)
  );
  const isAdmin = pathname.startsWith("/admin");
  // /auth/* (OAuth + password-reset callback) is intentionally not
  // locale-prefixed — providers redirect to a fixed URL configured once in
  // the Supabase dashboard, so it can't carry a /en or /ar segment.
  const isAuthCallback = pathname.startsWith("/auth");

  if (!hasLocale && !isAdmin && !isAuthCallback) {
    const locale = preferredLocale(request);
    const suffix = pathname === "/" ? "" : pathname;
    return NextResponse.redirect(new URL(`/${locale}${suffix}`, request.url));
  }

  // Refresh the customer Supabase session (if any) and propagate any
  // updated cookies. Skipped for /admin: that surface gets its own
  // Supabase client + cookie namespace in Phase 5 and must never read or
  // refresh the customer session here.
  let response = NextResponse.next({ request });
  if (isAdmin) return response;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: { name: "sb-petsdaily-customer" },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  await supabase.auth.getClaims();

  return response;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
