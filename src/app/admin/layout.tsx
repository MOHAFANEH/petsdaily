import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "../globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PetsDaily Admin",
  description: "PetsDaily back-office — internal use only.",
  robots: { index: false, follow: false },
};

// Deliberately its own root layout (own <html>/<body>, own font load) so the
// admin surface never inherits storefront chrome, locale routing, or public nav.
// Auth is enforced per-page/per-action here, not by a client-side role flag.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full bg-ink text-cloud">{children}</body>
    </html>
  );
}
