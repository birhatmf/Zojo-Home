"use client";

import { useRef, useState } from "react";
import { Check, MessageCircle, ShoppingBag } from "lucide-react";

import { addToCart, setCartOpen } from "@/lib/cart";

// Mobilde ekran altında sabit eylem çubuğu (PRD §58).
// Ekranı kaplamaması için fiyat, sepete ekle ve WhatsApp içerir.
export function MobileActionBar({
  productId,
  waLink,
  price,
}: {
  productId: string;
  waLink?: string | null;
  price: string;
}) {
  const [added, setAdded] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handleAdd() {
    addToCart(productId, 1);
    setCartOpen(true);
    setAdded(true);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => setAdded(false), 2000);
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-foreground bg-background pb-[env(safe-area-inset-bottom)] lg:hidden">
      <div className="wrap flex items-center gap-3 py-2.5">
        <p className="font-heading text-xl font-semibold tabular-nums">{price}</p>
        {waLink && (
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp'tan bilgi al"
            className="ml-auto inline-flex size-12 shrink-0 items-center justify-center rounded-xl border border-foreground"
          >
            <MessageCircle className="size-5" />
          </a>
        )}
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex h-12 flex-1 items-center justify-center gap-2 bg-accent px-3 text-sm font-semibold whitespace-nowrap text-accent-foreground"
        >
          {added ? (
            <>
              <Check className="size-4" />
              Sepete Eklendi
            </>
          ) : (
            <>
              <ShoppingBag className="size-4" />
              Sepete Ekle
            </>
          )}
        </button>
      </div>
    </div>
  );
}
