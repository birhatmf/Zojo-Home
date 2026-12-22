import type { Metadata } from "next";

import { CartView } from "@/components/storefront/cart-view";
import { getStorefrontTexts } from "@/lib/storefront-text";

export const metadata: Metadata = {
  title: "Sepet",
};

export default async function CartPage() {
  const texts = await getStorefrontTexts();

  return (
    <div className="wrap py-10 lg:py-16">
      <h1 className="font-heading text-5xl leading-none font-medium sm:text-6xl">Sepet</h1>
      <div className="mt-10">
        <CartView texts={texts} />
      </div>
    </div>
  );
}
