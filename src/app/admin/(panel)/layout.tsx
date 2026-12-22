import type { Metadata } from "next";
import Link from "next/link";

import { AdminNav } from "@/components/admin/admin-nav";
import { LogoutButton } from "@/components/admin/logout-button";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: { default: "Yönetim Paneli", template: "%s | Yönetim Paneli" },
  robots: { index: false },
};

export default async function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdmin();
  const pendingOrders = await prisma.order.count({ where: { status: "PENDING" } });

  return (
    <div className="flex min-h-svh flex-col bg-background lg:flex-row print:block">
      <aside className="flex flex-col bg-primary text-primary-foreground lg:sticky lg:top-0 lg:h-svh lg:w-60 lg:shrink-0 lg:overflow-y-auto lg:px-3 lg:py-6 print:hidden">
        <div className="flex h-14 items-center justify-between px-4 lg:h-auto lg:px-3">
          <Link href="/admin" className="font-heading text-xl font-semibold">
            Pink Home
          </Link>
          <span className="lg:hidden">
            <LogoutButton compact />
          </span>
        </div>
        <div className="no-scrollbar overflow-x-auto px-3 pb-3 lg:mt-8 lg:flex-1 lg:overflow-visible lg:px-0">
          <AdminNav role={admin.role} pendingOrders={pendingOrders} />
        </div>
        <div className="hidden border-t border-primary-foreground/20 px-3 pt-4 lg:mt-8 lg:block">
          <p className="text-sm font-medium">{admin.name}</p>
          <p className="text-xs text-primary-foreground/70">@{admin.username}</p>
          <LogoutButton />
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
