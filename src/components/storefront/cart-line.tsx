"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";

import { removeFromCart, setQuantity } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { displayName } from "@/lib/product";
import { effectivePrice, type CartProduct } from "@/lib/use-cart-products";

/** Sepet satırı; hem sepet sayfasında hem açılır sepette (compact) kullanılır. */
export function CartLine({
  product,
  quantity,
  compact = false,
  onNavigate,
}: {
  product: CartProduct;
  quantity: number;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const price = effectivePrice(product);
  const name = displayName(product.name);

  return (
    <li className={compact ? "flex gap-4 py-4" : "flex gap-4 py-6 sm:gap-6"}>
      <Link
        href={`/urun/${product.slug}`}
        onClick={onNavigate}
        className={`relative aspect-square shrink-0 overflow-hidden rounded-2xl bg-muted ${
          compact ? "w-24" : "w-28 sm:w-40"
        }`}
      >
        {product.imageUrl && (
          <Image
            src={product.imageUrl}
            alt={name}
            fill
            sizes={compact ? "6rem" : "10rem"}
            className="object-cover"
          />
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 py-0.5">
        <div className="flex items-start justify-between gap-3">
          <Link
            href={`/urun/${product.slug}`}
            onClick={onNavigate}
            className={`font-heading leading-tight font-semibold underline-offset-4 hover:underline ${
              compact ? "text-xl" : "text-2xl"
            }`}
          >
            {name}
          </Link>
          <button
            type="button"
            onClick={() => removeFromCart(product.id)}
            aria-label={`${name} ürününü sepetten çıkar`}
            className="-mt-2 -mr-3 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-destructive"
          >
            <Trash2 aria-hidden="true" className="size-4" />
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex h-11 items-center rounded-xl border border-input bg-card">
            <button
              type="button"
              onClick={() => setQuantity(product.id, quantity - 1)}
              aria-label={quantity > 1 ? "Miktarı azalt" : `${name} ürününü sepetten çıkar`}
              className="inline-flex size-11 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
            >
              <Minus aria-hidden="true" className="size-3.5" />
            </button>
            <span aria-live="polite" className="w-7 text-center font-semibold tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity(product.id, quantity + 1)}
              aria-label="Miktarı artır"
              className="inline-flex size-11 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
            >
              <Plus aria-hidden="true" className="size-3.5" />
            </button>
          </div>
          <p className="tabular-nums">
            <span className="text-lg font-semibold">{formatPrice(price * quantity)}</span>
            {quantity > 1 && !compact && (
              <span className="ml-2 text-sm text-muted-foreground">
                ({formatPrice(price)} × {quantity})
              </span>
            )}
          </p>
        </div>
      </div>
    </li>
  );
}
