import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  ProductListing,
  type ListingParams,
} from "@/components/storefront/product-listing";
import { getCategoryBySlug } from "@/services/catalog.service";

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) return { title: "Kategori" };
  return {
    title: category.seoTitle || category.name,
    description: category.seoDescription || category.description || undefined,
    openGraph: {
      title: category.seoTitle || category.name,
      description: category.seoDescription || category.description || undefined,
    },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: CategoryPageProps & { searchParams: Promise<ListingParams> }) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

  return (
    <ProductListing
      title={category.name}
      description={category.description}
      basePath={`/kategori/${category.slug}`}
      params={await searchParams}
      categoryId={category.id}
      emptyText="Bu kategoride henüz ürün bulunmuyor."
    />
  );
}
