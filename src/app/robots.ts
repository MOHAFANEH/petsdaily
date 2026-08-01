import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Belt-and-suspenders alongside the noindex meta tags on these
        // routes themselves — a crawler that ignores robots.txt still hits
        // the per-page robots meta tag.
        disallow: ["/admin", "/api", "/*/cart", "/*/checkout", "/*/account", "/*/orders", "/*/login", "/*/signup", "/*/forgot-password", "/*/reset-password", "/*/complete-profile"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
