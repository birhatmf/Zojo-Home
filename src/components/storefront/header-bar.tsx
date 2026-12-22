"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, LogIn, LogOut, Search, User, UserPlus } from "lucide-react";

import { MobileNav } from "@/components/storefront/mobile-nav";
import { CartDrawer } from "@/components/storefront/cart-drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type HeaderBarProps = {
  siteName: string;
  siteTitle: string;
  logoUrl?: string;
  links: { label: string; href: string }[];
  categories: { name: string; slug: string }[];
  // Giriş yapmış müşterinin adı; null ise menüde Giriş Yap + Üye Ol gösterilir.
  customerName?: string | null;
  // Giriş yapmış müşterinin e-postası (menü başlığında gösterilir).
  customerEmail?: string | null;
  // Sunucu action'ı: giriş yapmış müşteri için çıkış.
  logoutAction?: () => Promise<void>;
  texts?: {
    categories: string;
    cart: string;
    openMenu: string;
  };
};

const iconButton =
  "relative inline-flex size-11 items-center justify-center transition-colors hover:text-accent";

export function HeaderBar({
  siteName,
  siteTitle,
  logoUrl,
  links,
  categories,
  customerName = null,
  customerEmail = null,
  logoutAction,
  texts,
}: HeaderBarProps) {
  const pathname = usePathname();

  const logo = (
    <Link href="/" aria-label={siteTitle} className="shrink-0 font-heading text-2xl font-semibold">
      {logoUrl ? (
        <Image
          src={logoUrl}
          alt={siteTitle}
          width={192}
          height={48}
          className="h-11 w-auto object-contain lg:h-12"
        />
      ) : (
        siteName
      )}
    </Link>
  );

  // Ödeme adımında dikkat dağıtan menü yerine yalnızca geri dönüş kalır.
  if (pathname === "/siparis") {
    return (
      <header className="border-b border-border">
        <div className="wrap flex h-18 items-center justify-between gap-4">
          {logo}
          <Link
            href="/sepet"
            className="inline-flex h-11 items-center gap-2 text-sm font-medium transition-colors hover:text-accent"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Sepete dön
          </Link>
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="wrap flex h-18 items-center gap-2 lg:gap-10">
        <MobileNav
          siteName={siteName}
          links={links}
          categories={categories}
          customerName={customerName}
          texts={{
            categories: texts?.categories ?? "Kategoriler",
            openMenu: texts?.openMenu ?? "Menüyü aç",
          }}
        />
        {logo}

        <nav className="hidden flex-1 items-center gap-7 lg:flex" aria-label="Ana menü">
          {links.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`border-b-2 py-1 text-[0.9375rem] font-medium transition-colors ${
                  active ? "border-accent" : "border-transparent hover:border-foreground"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="-mr-2 ml-auto flex items-center">
          <form action="/urunler" role="search" className="relative mr-2 hidden xl:block">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              name="q"
              maxLength={100}
              aria-label="Ürün ara"
              placeholder="Masa, köşe takımı, 200 cm"
              className="rounded-xl h-11 w-64 bg-secondary pr-3 pl-9 text-sm outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
            />
          </form>
          <Link href="/urunler" aria-label="Ürün ara" className={`${iconButton} xl:hidden`}>
            <Search aria-hidden="true" className="size-5" />
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={customerName ? "Hesap menüsü" : "Giriş yap veya üye ol"}
                className={`${iconButton} max-sm:hidden`}
              >
                <User aria-hidden="true" className="size-5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {customerName ? (
                <>
                  <DropdownMenuLabel className="truncate">
                    <span className="block font-medium text-foreground">{customerName}</span>
                    {customerEmail && <span className="truncate">{customerEmail}</span>}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/hesabim">
                      <User />
                      Hesabım
                    </Link>
                  </DropdownMenuItem>
                  {logoutAction && (
                    <form action={logoutAction}>
                      <DropdownMenuItem asChild>
                        <button type="submit" className="w-full">
                          <LogOut />
                          Çıkış Yap
                        </button>
                      </DropdownMenuItem>
                    </form>
                  )}
                </>
              ) : (
                <>
                  <DropdownMenuItem asChild>
                    <Link href="/giris">
                      <LogIn />
                      Giriş Yap
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/kayit">
                      <UserPlus />
                      Üye Ol
                    </Link>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          <CartDrawer label={texts?.cart ?? "Sepet"} className={iconButton} />
        </div>
      </div>
    </header>
  );
}
