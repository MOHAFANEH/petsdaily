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

function refreshSession(request: NextRequest, cookieName: string) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: { name: cookieName },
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

  return { supabase, getResponse: () => response };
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

  // Admin gets its own session refresh, using the "sb-petsdaily-admin"
  // cookie namespace — entirely separate from the customer session below,
  // so a customer login can never satisfy an admin check or vice versa.
  const cookieName = isAdmin ? "sb-petsdaily-admin" : "sb-petsdaily-customer";
  const { supabase, getResponse } = refreshSession(request, cookieName);

  await supabase.auth.getClaims();

  return getResponse();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)"],
};
