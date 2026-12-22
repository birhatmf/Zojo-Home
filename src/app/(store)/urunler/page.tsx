import type { Metadata } from "next";

import {
  ProductListing,
  type ListingParams,
} from "@/components/storefront/product-listing";

export const metadata: Metadata = {
  title: "Ürünler",
  description: "Butik ahşap mobilya koleksiyonumuz.",
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<ListingParams>;
}) {
  return (
    <ProductListing
      title="Ürünler"
      basePath="/urunler"
      params={await searchParams}
      emptyText="Henüz yayında ürün bulunmuyor."
    />
  );
}
