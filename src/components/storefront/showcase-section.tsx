import Link from "next/link";

import { ShowcaseTrack } from "@/components/storefront/showcase-track";
import { SmartImage } from "@/components/storefront/smart-image";
import { discountPercent, formatPrice } from "@/lib/format";
import { toProductCardData } from "@/lib/product";

type ShowcaseProduct = Parameters<typeof toProductCardData>[0] & { id: string };

/** Vitrin: yana kayan büyük fotoğraflar; altlarında gerçek ölçü çizgisi. */
export function ShowcaseSection({
  heading,
  linkLabel,
  products,
}: {
  heading: string;
  linkLabel: string;
  products: ShowcaseProduct[];
}) {
  if (products.length === 0) return null;

  return (
    <section className="bg-blush py-16 lg:py-24">
      <ShowcaseTrack heading={heading} linkLabel={linkLabel}>
        {products.map((raw) => {
          const product = toProductCardData(raw);
          const discounted = discountPercent(product.price, product.discountPrice) !== null;
          return (
            <li key={raw.id} className="w-[84vw] max-w-[44rem] shrink-0 snap-start">
              <Link href={`/urun/${product.slug}`} className="group block">
                <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-background">
                  <SmartImage
                    src={product.coverImage?.url}
                    alt={product.coverImage?.altText || product.name}
                    fallbackLabel={product.name}
                    sizes="(min-width: 1024px) 44rem, 84vw"
                  />
                </div>
                {product.dimensions && <DimensionLine label={product.dimensions} />}
                <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                  <h3 className="font-heading text-3xl font-semibold underline-offset-4 group-hover:underline">
                    {product.name}
                  </h3>
                  <p className="flex items-baseline gap-2 text-lg font-semibold tabular-nums">
                    {formatPrice(discounted ? product.discountPrice! : product.price)}
                    {discounted && (
                      <s className="text-sm font-normal text-foreground/70">
                        {formatPrice(product.price)}
                      </s>
                    )}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
      </ShowcaseTrack>
    </section>
  );
}

/** Teknik resimdeki gibi iki ucu kapalı ölçü çizgisi. */
export function DimensionLine({ label }: { label: string }) {
  return (
    <p className="mt-3 flex h-5 items-center gap-3 text-sm font-medium tabular-nums">
      <span aria-hidden="true" className="h-3 w-px bg-foreground" />
      <span aria-hidden="true" className="-ml-3 h-px flex-1 bg-foreground" />
      {label}
      <span aria-hidden="true" className="-mr-3 h-px flex-1 bg-foreground" />
      <span aria-hidden="true" className="h-3 w-px bg-foreground" />
    </p>
  );
}
