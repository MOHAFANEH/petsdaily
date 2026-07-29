import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentAdmin } from "@/lib/admin/auth";
import { AdminNav } from "@/components/admin/AdminNav";

// Every route under this group requires a valid admin session (checked
// server-side against admin_users, not a client-side flag) — redirect to
// /admin/login otherwise.
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");

  return (
    <div className="flex min-h-full flex-col">
      <header className="flex items-center justify-between border-b border-cloud/10 px-6 py-4">
        <Link href="/admin" className="font-body text-lg font-bold text-cloud">
          PetsDaily Admin
        </Link>
        <span className="font-body text-sm text-cloud/60">{admin.email}</span>
      </header>
      {/* Stacks on mobile: a 224px sidebar beside content leaves ~100px of
          usable width at 375px. min-w-0 lets the main column shrink so its
          scrollable tables don't force the page wider. */}
      <div className="flex flex-1 flex-col md:flex-row">
        <AdminNav />
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
