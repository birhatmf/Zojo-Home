"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Armchair,
  FileText,
  Hammer,
  House,
  Images,
  LayoutList,
  Settings,
  ShoppingBag,
  Users,
  type LucideIcon,
} from "lucide-react";

type NavLink = { href: string; label: string; icon: LucideIcon; adminOnly?: boolean };

const groups: { title: string; links: NavLink[] }[] = [
  {
    title: "Satış",
    links: [
      { href: "/admin", label: "Ana ekran", icon: House },
      { href: "/admin/orders", label: "Siparişler", icon: ShoppingBag },
      { href: "/admin/orders/production", label: "Üretim takibi", icon: Hammer },
    ],
  },
  {
    title: "Mağaza",
    links: [
      { href: "/admin/products", label: "Ürünler", icon: Armchair },
      { href: "/admin/categories", label: "Kategoriler", icon: LayoutList },
      { href: "/admin/content", label: "İçerik", icon: FileText },
      { href: "/admin/media", label: "Medya", icon: Images },
    ],
  },
  {
    title: "Yönetim",
    links: [
      { href: "/admin/settings", label: "Ayarlar", icon: Settings, adminOnly: true },
      { href: "/admin/users", label: "Yöneticiler", icon: Users, adminOnly: true },
    ],
  },
];

export function AdminNav({
  role = "EDITOR",
  pendingOrders = 0,
}: {
  role?: "ADMIN" | "EDITOR";
  /** Onay bekleyen sipariş sayısı; "Siparişler" yanında gösterilir. */
  pendingOrders?: number;
}) {
  const pathname = usePathname();
  const visible = groups
    .map((group) => ({
      ...group,
      links: group.links.filter((link) => !link.adminOnly || role === "ADMIN"),
    }))
    .filter((group) => group.links.length > 0);
  // En uzun eşleşme: "Üretim takibi" açıkken "Siparişler" de yanmasın.
  const current = visible
    .flatMap((group) => group.links)
    .filter((link) =>
      link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href),
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav className="flex gap-1 lg:flex-col lg:gap-6" aria-label="Yönetim menüsü">
      {visible.map((group) => (
        <div key={group.title} className="flex gap-1 lg:flex-col">
          <p className="hidden px-3 pb-1 text-xs text-primary-foreground/60 lg:block">
            {group.title}
          </p>
          {group.links.map(({ href, label, icon: Icon }) => {
            const active = href === current;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium whitespace-nowrap transition-colors lg:min-h-10 ${
                  active
                    ? "bg-primary-foreground text-primary"
                    : "text-primary-foreground/80 hover:bg-primary-foreground/10 hover:text-primary-foreground"
                }`}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                {label}
                {href === "/admin/orders" && pendingOrders > 0 && (
                  <span className="ml-auto rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground tabular-nums">
                    {pendingOrders}
                    <span className="sr-only"> onay bekliyor</span>
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
