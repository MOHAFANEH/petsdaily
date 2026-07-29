"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createAdminAuthClient } from "@/lib/supabase/admin-client";
import { cn } from "@/lib/utils";

const links = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/notifications", label: "Notifications" },
  { href: "/admin/settings", label: "Social links" },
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
    <nav className="flex w-56 shrink-0 flex-col gap-1 border-e border-cloud/10 px-4 py-6">
      {links.map((link) => {
        const isActive = link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "rounded-lg px-3 py-2 font-body text-sm font-medium transition-colors",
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
        className="mt-4 rounded-lg px-3 py-2 text-start font-body text-sm font-medium text-cloud/70 hover:bg-cloud/5 hover:text-cloud"
      >
        Log out
      </button>
    </nav>
  );
}
