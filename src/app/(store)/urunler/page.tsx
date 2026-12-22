import type { Metadata } from "next";
import Link from "next/link";

import {
  ProductListing,
  type ListingParams,
} from "@/components/storefront/product-listing";
import { getActiveCategories } from "@/services/catalog.service";

export const metadata: Metadata = {
  title: "Ürünler",
  description: "Butik ahşap mobilya koleksiyonumuz.",
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<ListingParams>;
}) {
  const [params, categories] = await Promise.all([
    searchParams,
    getActiveCategories(),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-16">
      <header>
        <h1 className="font-heading text-3xl font-medium sm:text-4xl">Ürünler</h1>
        {categories.length > 0 && (
          <nav className="mt-5 flex flex-wrap gap-x-6 gap-y-2" aria-label="Kategoriler">
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/kategori/${category.slug}`}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {category.name}
              </Link>
            ))}
          </nav>
        )}
      </header>

      <ProductListing
        basePath="/urunler"
        params={params}
        emptyText="Henüz yayında ürün bulunmuyor."
      />
    </div>
  );
}
