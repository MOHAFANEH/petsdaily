"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createAdminAuthClient } from "@/lib/supabase/admin-client";
import { cn } from "@/lib/utils";

const links = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/coupons", label: "Coupons" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/notifications", label: "Notifications" },
  { href: "/admin/chats", label: "AI Chats" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/legal", label: "Legal pages" },
  { href: "/admin/admins", label: "Admin users" },
];

export function AdminNav() {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    const supabase = createAdminAuthClient();
    await supabase.auth.signOut();
    router.push("/admin/login");
    router.refresh();
  };

  return (
    <nav className="flex shrink-0 flex-row gap-1 overflow-x-auto border-b border-cloud/10 px-4 py-3 md:w-56 md:flex-col md:overflow-visible md:border-b-0 md:border-e md:py-6">
      {links.map((link) => {
        const isActive = link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "whitespace-nowrap rounded-lg px-3 py-2 font-body text-sm font-medium transition-colors",
              isActive ? "bg-marigold/20 text-marigold" : "text-cloud/70 hover:bg-cloud/5 hover:text-cloud"
            )}
          >
            {link.label}
          </Link>
        );
      })}
      <button
        type="button"
        onClick={handleLogout}
        className="whitespace-nowrap rounded-lg px-3 py-2 text-start font-body text-sm font-medium text-cloud/70 hover:bg-cloud/5 hover:text-cloud md:mt-4"
      >
        Log out
      </button>
    </nav>
  );
}
