import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { ProductCard, type ProductCardData } from "@/components/storefront/product-card";

export function SectionHeading({
  heading,
  linkLabel,
  href = "/urunler",
}: {
  heading: string;
  linkLabel?: string;
  href?: string;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
      <h2 className="font-heading text-4xl leading-none font-medium sm:text-5xl">{heading}</h2>
      {linkLabel && (
        <Link
          href={href}
          className="inline-flex min-h-11 items-center gap-2 font-medium underline-offset-4 hover:text-accent hover:underline"
        >
          {linkLabel}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      )}
    </div>
  );
}

export function ProductGridSection({
  heading,
  linkLabel,
  products,
  lead = false,
}: {
  heading: string;
  linkLabel?: string;
  products: ProductCardData[];
  /** Dört ürün varsa ilkini büyük gösterir. */
  lead?: boolean;
}) {
  if (products.length === 0) return null;
  const mosaic = lead && products.length === 4;

  return (
    <section className="wrap py-16 lg:py-24">
      <SectionHeading heading={heading} linkLabel={linkLabel} />
      <div
        className={`mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:mt-10 lg:grid-cols-4 ${
          mosaic ? "lg:grid-rows-[auto_auto]" : ""
        }`}
      >
        {products.map((product, index) => {
          const big = mosaic && index === 0;
          const wide = mosaic && index === 3;
          return (
            <ProductCard
              key={product.slug}
              product={product}
              className={big ? "col-span-2 lg:row-span-2" : wide ? "col-span-2" : ""}
              imageClassName={
                big
                  ? "aspect-[4/3] lg:aspect-auto lg:flex-1"
                  : wide
                    ? "aspect-[4/3] lg:aspect-[2/1]"
                    : "aspect-[4/5]"
              }
              sizes={big || wide ? "(min-width: 1024px) 50vw, 100vw" : undefined}
            />
          );
        })}
      </div>
    </section>
  );
}
