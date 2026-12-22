"use client";

import { useMemo } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";

import { CartLine } from "@/components/storefront/cart-line";
import { removeFromCart, useCartStorageWarning } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import type { StorefrontTextKey } from "@/lib/storefront-text";
import { effectivePrice, useCartProducts } from "@/lib/use-cart-products";

export function CartView({
  texts,
}: {
  texts?: Record<StorefrontTextKey, string>;
}) {
  const { cart, products, isLoading } = useCartProducts();
  const storageWarning = useCartStorageWarning();

  const productMap = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );
  const staleItems = isLoading ? [] : cart.filter((item) => !productMap.has(item.productId));
  const activeItems = isLoading ? [] : cart.filter((item) => productMap.has(item.productId));

  const total = activeItems.reduce((sum, item) => {
    const product = productMap.get(item.productId);
    return product ? sum + effectivePrice(product) * item.quantity : sum;
  }, 0);

  if (cart.length === 0) {
    return (
      <div className="py-16 text-center">
        <h1 className="font-heading text-2xl font-medium">{texts?.["cart.emptyTitle"] ?? "Sepetiniz boş"}</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {texts?.["cart.emptyDescription"] ?? "Koleksiyonumuzdan beğendiğiniz parçaları sepete ekleyebilirsiniz."}
        </p>
        <Link
          href="/urunler"
          className="mt-6 inline-flex rounded-xl h-11 items-center bg-primary px-8 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/85"
        >
          {texts?.["cart.explore"] ?? "Ürünleri Keşfet"}
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_24rem] lg:gap-16">
      <div>
        {storageWarning && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 border border-amber-300/40 bg-amber-50 p-4 text-sm text-amber-900"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>
              {storageWarning.reason === "quota"
                ? "Tarayıcı depolama alanı dolu. Sepetiniz yalnızca bu oturum boyunca saklanacak; sayfa yenilenirse kaybolabilir."
                : "Tarayıcınız sepeti kalıcı olarak saklamıyor (gizli mod vb.). Sepetiniz yalnızca bu oturum boyunca saklanacak."}
            </span>
          </div>
        )}
        <ul className="divide-y divide-border border-y border-foreground">
          {activeItems.map((item) => (
            <CartLine
              key={item.productId}
              product={productMap.get(item.productId)!}
              quantity={item.quantity}
            />
          ))}
        </ul>

        {staleItems.length > 0 && (
          <div className="mt-4 rounded-sm border border-border bg-secondary/60 p-4 text-sm">
            <p className="text-muted-foreground">
              Sepetinizdeki bazı ürünler artık mevcut değil.
            </p>
            <ul className="mt-2 space-y-1">
              {staleItems.map((item) => (
                <li key={item.productId} className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Ürün kaldırılmalı</span>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.productId)}
                    className="text-xs font-medium text-accent underline-offset-4 hover:underline"
                  >
                    Sepetten Çıkar
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <aside className="self-start rounded-3xl bg-secondary p-6 lg:sticky lg:top-28 lg:p-8">
        <h2 className="font-heading text-3xl font-medium">{texts?.["checkout.summary"] ?? "Sipariş Özeti"}</h2>
        <dl className="mt-6 space-y-3 tabular-nums">
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">{texts?.["cart.subtotal"] ?? "Ara Toplam"}</dt>
            <dd>{formatPrice(total)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-muted-foreground">{texts?.["cart.delivery"] ?? "Teslimat"}</dt>
            <dd>{texts?.["cart.deliveryNote"] ?? "Üretim sonrası belirtilir"}</dd>
          </div>
          <div className="flex items-center justify-between border-t border-foreground pt-4 text-lg font-semibold">
            <dt>{texts?.["cart.total"] ?? "Toplam"}</dt>
            <dd className="font-heading text-3xl">{formatPrice(total)}</dd>
          </div>
        </dl>
        <Link
          href="/siparis"
          aria-disabled={isLoading || total === 0}
          className={`mt-6 inline-flex rounded-xl h-13 w-full items-center justify-center font-semibold transition-colors ${
            isLoading || total === 0
              ? "pointer-events-none bg-accent/50 text-accent-foreground"
              : "bg-accent text-accent-foreground hover:bg-primary"
          }`}
        >
          {texts?.["cart.checkout"] ?? "Siparişi Tamamla"}
        </Link>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          {texts?.["cart.noOnlinePayment"] ?? "Online ödeme alınmamaktadır. Sipariş talebiniz firma tarafından onaylandıktan sonra sizinle iletişime geçilir."}
        </p>
      </aside>
    </div>
  );
}
