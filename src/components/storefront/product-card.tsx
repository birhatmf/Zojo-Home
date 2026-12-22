import Link from "next/link";

import { SmartImage } from "@/components/storefront/smart-image";
import { discountPercent, formatPrice } from "@/lib/format";

export type ProductCardData = {
  slug: string;
  name: string;
  dimensions: string | null;
  price: string;
  discountPrice: string | null;
  coverImage: { url: string; altText: string | null } | null;
  hoverImage: { url: string; altText: string | null } | null;
};

export function ProductCard({
  product,
  priority,
  headingLevel = "h3",
  className = "",
  imageClassName = "aspect-[4/5]",
  sizes,
}: {
  product: ProductCardData;
  priority?: boolean;
  headingLevel?: "h2" | "h3";
  className?: string;
  imageClassName?: string;
  sizes?: string;
}) {
  const percent = discountPercent(product.price, product.discountPrice);
  const Heading = headingLevel;

  return (
    <Link href={`/urun/${product.slug}`} className={`group flex flex-col ${className}`}>
      <div className={`relative ${imageClassName}`}>
        <div
          className={`absolute inset-0 overflow-hidden rounded-2xl bg-muted`}
        >
          <SmartImage
            src={product.coverImage?.url}
            alt={product.coverImage?.altText || product.name}
            fallbackLabel={product.name}
            priority={priority}
            sizes={sizes}
          />
          {product.hoverImage && (
            <div className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
              <SmartImage src={product.hoverImage.url} alt="" sizes={sizes} />
            </div>
          )}
        </div>
        {/* İndirim oranı görselin üstüne değil, köşedeki ek boşluğuna oturur */}
        {percent !== null && (
          <span className="joint flex h-11 min-w-14 items-center justify-center pt-1.5 pl-2.5 font-heading text-lg font-semibold text-accent">
            <span className="sr-only">İndirim oranı </span>%{percent}
          </span>
        )}
      </div>
      <Heading className="mt-3 font-heading text-xl leading-tight font-semibold underline-offset-4 group-hover:underline sm:text-[1.375rem]">
        {product.name}
      </Heading>
      {product.dimensions && (
        <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">{product.dimensions}</p>
      )}
      <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 tabular-nums">
        {percent !== null && product.discountPrice ? (
          <>
            <span className="font-semibold text-accent">{formatPrice(product.discountPrice)}</span>
            <s className="text-sm text-muted-foreground">{formatPrice(product.price)}</s>
          </>
        ) : (
          <span className="font-semibold">{formatPrice(product.price)}</span>
        )}
      </p>
    </Link>
  );
}
