import { dimensionLabel } from "@/lib/dimensions";

/** Ürün adını vitrinde tek yazıma getirir: "RELAX DOLAP" → "Relax Dolap". */
export function displayName(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((word) => {
      if (/\d/.test(word) || /^(cm|ve|ile)$/i.test(word)) return word.toLocaleLowerCase("tr");
      if (/^(tv|led|vip)$/i.test(word)) return word.toUpperCase();
      return word.charAt(0).toLocaleUpperCase("tr") + word.slice(1).toLocaleLowerCase("tr");
    })
    .join(" ");
}

type WithImages = {
  slug: string;
  name: string;
  dimensions: string | null;
  price: string | number | { toString(): string };
  discountPrice: string | number | { toString(): string } | null;
  images: { url: string; altText: string | null; isCover: boolean; sortOrder: number }[];
};

export function getCoverImage(product: WithImages) {
  return product.images.find((image) => image.isCover) ?? product.images[0] ?? null;
}

// Kart hover'ında gösterilecek ikinci görsel (kapak dışındaki ilk görsel).
export function getHoverImage(product: WithImages) {
  const cover = getCoverImage(product);
  return product.images.find((image) => image !== cover) ?? null;
}

export function toProductCardData(product: WithImages) {
  const cover = getCoverImage(product);
  const hover = getHoverImage(product);
  return {
    slug: product.slug,
    name: displayName(product.name),
    dimensions: dimensionLabel(product.dimensions),
    price: String(product.price),
    discountPrice:
      product.discountPrice !== null && product.discountPrice !== undefined
        ? String(product.discountPrice)
        : null,
    coverImage: cover ? { url: cover.url, altText: cover.altText } : null,
    hoverImage: hover ? { url: hover.url, altText: hover.altText } : null,
  };
}
