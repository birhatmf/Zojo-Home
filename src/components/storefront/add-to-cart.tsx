"use client";

import { useState } from "react";
import { Check, Minus, Plus } from "lucide-react";

import { addToCart, setCartOpen } from "@/lib/cart";

export function AddToCart({ productId }: { productId: string }) {
  const [quantity, setQuantityLocal] = useState(1);
  const [added, setAdded] = useState(false);

  function handleAdd() {
    addToCart(productId, quantity);
    setCartOpen(true);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 2000);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="inline-flex rounded-xl h-13 items-center border border-input bg-card">
        <button
          type="button"
          onClick={() => setQuantityLocal((q) => Math.max(1, q - 1))}
          disabled={quantity <= 1}
          aria-label="Miktarı azalt"
          className="inline-flex h-full w-11 items-center justify-center text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
        >
          <Minus className="size-4" />
        </button>
        <span aria-live="polite" className="w-8 text-center font-semibold tabular-nums">
          {quantity}
        </span>
        <button
          type="button"
          onClick={() => setQuantityLocal((q) => Math.min(99, q + 1))}
          aria-label="Miktarı artır"
          className="inline-flex h-full w-11 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
        >
          <Plus className="size-4" />
        </button>
      </div>
      <button
        type="button"
        onClick={handleAdd}
        className="inline-flex rounded-xl h-13 flex-1 items-center justify-center gap-2 bg-accent px-6 font-semibold text-accent-foreground transition-colors hover:bg-primary"
      >
        {added ? (
          <>
            <Check className="size-4" />
            Sepete Eklendi
          </>
        ) : (
          "Sepete Ekle"
        )}
      </button>
    </div>
  );
}
