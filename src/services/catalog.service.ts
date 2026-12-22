import "server-only";

import { prisma } from "@/lib/prisma";

const productInclude = {
  images: { orderBy: { sortOrder: "asc" as const } },
  categories: true,
} as const;

/** Verilen kimliklerdeki ürünler, aynı sırayla. */
export async function getProductsByIds(ids: string[]) {
  const products = await prisma.product.findMany({
    where: { id: { in: ids }, status: "ACTIVE" },
    include: productInclude,
  });
  const byId = new Map(products.map((product) => [product.id, product]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

export async function getFeaturedProducts() {
  return prisma.product.findMany({
    where: { status: "ACTIVE", featured: true },
    include: productInclude,
    orderBy: { createdAt: "desc" },
    take: 4,
  });
}

export async function getProductBySlug(slug: string) {
  return prisma.product.findFirst({
    where: { slug, status: "ACTIVE" },
    include: productInclude,
  });
}

export async function getActiveCategories() {
  return prisma.category.findMany({
    where: { active: true },
    orderBy: { sortOrder: "asc" },
  });
}

/** Kategori dizini: ürün sayısı ve kapak (kategori görseli yoksa ilk ürününki). */
export async function getCategoryIndex() {
  const categories = await prisma.category.findMany({
    where: { active: true, products: { some: { status: "ACTIVE" } } },
    orderBy: { sortOrder: "asc" },
    include: {
      _count: { select: { products: { where: { status: "ACTIVE" } } } },
      products: {
        where: { status: "ACTIVE", images: { some: {} } },
        orderBy: { createdAt: "desc" },
        take: 8,
        include: { images: { orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }], take: 1 } },
      },
    },
  });
  // Bir ürün birden çok kategoride olabilir; aynı fotoğraf tekrar etmesin.
  const used = new Set<string>();
  return categories.map((category) => {
    const covers = category.products.map((product) => product.images[0].url);
    const imageUrl =
      category.image || covers.find((url) => !used.has(url)) || covers[0] || null;
    if (imageUrl) used.add(imageUrl);
    return {
      name: category.name,
      slug: category.slug,
      count: category._count.products,
      imageUrl,
    };
  });
}

/** Aynı kategorilerden, ürünün kendisi hariç öneriler. */
export async function getRelatedProducts(productId: string, categoryIds: string[], limit = 4) {
  return prisma.product.findMany({
    where: {
      status: "ACTIVE",
      id: { not: productId },
      categories: { some: { id: { in: categoryIds } } },
    },
    include: productInclude,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function getCategoryBySlug(slug: string) {
  return prisma.category.findFirst({ where: { slug, active: true } });
}

// Ana sayfa "Vitrin": admin'in seçtiği, sıralı ve aktif ürünler.
export async function getShowcaseProducts(limit = 4) {
  const items = await prisma.showcaseProduct.findMany({
    where: { product: { status: "ACTIVE" } },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    take: limit,
    include: { product: { include: productInclude } },
  });
  return items.map((item) => item.product);
}

// İndirimli fiyatı normal fiyatından küçük olan aktif ürünler.
// discountPrice ile price kolon karşılaştırması Prisma'da doğrudan
// yapılamadığı için eşleşenler JS tarafında filtrelenir.
export async function getDiscountedProducts(limit = 4) {
  const products = await prisma.product.findMany({
    where: { status: "ACTIVE", discountPrice: { not: null } },
    include: productInclude,
    orderBy: { updatedAt: "desc" },
  });
  return products
    .filter(
      (product) =>
        product.discountPrice !== null &&
        Number(product.discountPrice) > 0 &&
        Number(product.discountPrice) < Number(product.price),
    )
    .slice(0, limit);
}

export async function getNewestProducts(limit = 8) {
  return prisma.product.findMany({
    where: { status: "ACTIVE" },
    include: productInclude,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}
