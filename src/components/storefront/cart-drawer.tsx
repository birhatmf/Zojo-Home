"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShoppingBag } from "lucide-react";

import { CartBadge } from "@/components/storefront/cart-badge";
import { CartLine } from "@/components/storefront/cart-line";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { removeFromCart, setCartOpen, useCartOpen } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { effectivePrice, useCartProducts } from "@/lib/use-cart-products";

const close = () => setCartOpen(false);

/** Sepet simgesi: sayfadan ayrılmadan özet açar. Sepete ekleyince de açılır. */
export function CartDrawer({ label, className }: { label: string; className: string }) {
  const open = useCartOpen();
  const pathname = usePathname();

  // Sepet sayfasındayken aynı içeriği ikinci kez açmanın anlamı yok.
  if (pathname === "/sepet") {
    return (
      <Link href="/sepet" aria-label={label} aria-current="page" className={className}>
        <ShoppingBag aria-hidden="true" className="size-5" />
        <CartBadge />
      </Link>
    );
  }

  return (
    <Sheet open={open} onOpenChange={setCartOpen}>
      <SheetTrigger aria-label={label} className={className}>
        <ShoppingBag aria-hidden="true" className="size-5" />
        <CartBadge />
      </SheetTrigger>
      <SheetContent className="gap-0 bg-background text-base data-[side=right]:w-full data-[side=right]:sm:max-w-md data-[side=right]:sm:rounded-l-3xl">
        <DrawerBody />
      </SheetContent>
    </Sheet>
  );
}

// Ürün bilgisi yalnızca çekmece açıkken istenir.
function DrawerBody() {
  const { cart, products, isLoading } = useCartProducts();
  const productMap = new Map(products.map((product) => [product.id, product]));
  const lines = cart.flatMap((item) => {
    const product = productMap.get(item.productId);
    return product ? [{ product, quantity: item.quantity }] : [];
  });
  const total = lines.reduce(
    (sum, line) => sum + effectivePrice(line.product) * line.quantity,
    0,
  );
  const missing = isLoading ? [] : cart.filter((item) => !productMap.has(item.productId));

  return (
    <>
      <div className="border-b border-border px-5 py-5 sm:px-7">
        <SheetTitle className="font-heading text-3xl font-medium">Sepetiniz</SheetTitle>
        <SheetDescription className="sr-only">Sepetinizdeki ürünlerin özeti</SheetDescription>
      </div>

      {cart.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 px-7 text-center">
          <p className="font-heading text-2xl">Sepetiniz boş</p>
          <Link
            href="/urunler"
            onClick={close}
            className="inline-flex h-12 items-center rounded-xl bg-primary px-6 font-semibold text-primary-foreground transition-colors hover:bg-accent"
          >
            Ürünleri keşfet
          </Link>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-7">
            {isLoading && lines.length === 0 ? (
              <p role="status" className="py-6 text-muted-foreground">
                Sepetiniz yükleniyor…
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {lines.map((line) => (
                  <CartLine key={line.product.id} {...line} compact onNavigate={close} />
                ))}
              </ul>
            )}
            {missing.length > 0 && (
              <div className="my-4 rounded-2xl bg-secondary p-4 text-sm">
                <p>Sepetinizdeki {missing.length} ürün artık satışta değil, toplama eklenmedi.</p>
                <button
                  type="button"
                  onClick={() => missing.forEach((item) => removeFromCart(item.productId))}
                  className="mt-1 inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:text-accent"
                >
                  Sepetten kaldır
                </button>
              </div>
            )}
          </div>

          <div className="border-t border-border bg-secondary px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:px-7">
            <p className="flex items-baseline justify-between">
              <span className="font-semibold">Toplam</span>
              <span className="font-heading text-3xl font-semibold tabular-nums">
                {formatPrice(total)}
              </span>
            </p>
            <p className="mt-1 text-sm text-muted-foreground">Nakliye toplama dahil değildir.</p>
            <Link
              href="/siparis"
              onClick={close}
              aria-disabled={total === 0}
              className={`mt-4 inline-flex h-13 w-full items-center justify-center rounded-xl bg-accent font-semibold text-accent-foreground transition-colors hover:bg-primary ${
                total === 0 ? "pointer-events-none opacity-50" : ""
              }`}
            >
              Siparişi tamamla
            </Link>
            <Link
              href="/sepet"
              onClick={close}
              className="mt-1 inline-flex min-h-11 w-full items-center justify-center font-medium underline-offset-4 hover:underline"
            >
              Sepet sayfasına git
            </Link>
          </div>
        </>
      )}
    </>
  );
}
