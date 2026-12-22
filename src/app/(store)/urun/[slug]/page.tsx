import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, MessageCircle } from "lucide-react";

import { AddToCart } from "@/components/storefront/add-to-cart";
import { MobileActionBar } from "@/components/storefront/mobile-action-bar";
import { ProductGallery } from "@/components/storefront/product-gallery";
import { ProductGridSection } from "@/components/storefront/product-grid-section";
import { RoomPlan } from "@/components/storefront/room-plan";
import { productPieces } from "@/lib/dimensions";
import { discountPercent, formatPrice, whatsappUrl } from "@/lib/format";
import { displayName, toProductCardData } from "@/lib/product";
import { getSiteSettings } from "@/lib/settings";
import { getStorefrontTexts } from "@/lib/storefront-text";
import { safeJsonLd } from "@/lib/utils";
import { getProductBySlug, getRelatedProducts } from "@/services/catalog.service";

type ProductPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Ürün Bulunamadı" };
  const title = product.seoTitle || displayName(product.name);
  const description = product.seoDescription || product.shortDescription || undefined;
  const cover = product.images.find((i) => i.isCover) ?? product.images[0];
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      ...(cover ? { images: [{ url: cover.url }] } : {}),
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const [product, settings, texts] = await Promise.all([
    getProductBySlug(slug),
    getSiteSettings(),
    getStorefrontTexts(),
  ]);
  if (!product) notFound();

  const name = displayName(product.name);
  const pieces = productPieces(product);
  const related = await getRelatedProducts(
    product.id,
    product.categories.map((category) => category.id),
  );

  const discountPrice =
    product.discountPrice !== null &&
    Number(product.discountPrice) > 0 &&
    Number(product.discountPrice) < Number(product.price)
      ? product.discountPrice
      : null;
  const percent = discountPercent(product.price, discountPrice);

  const waLink = settings.whatsapp
    ? whatsappUrl(
        settings.whatsapp,
        `Merhaba,\n\n${product.name}\nÜrün Kodu: ${product.productCode}\n\nürünü hakkında bilgi almak istiyorum.`,
      )
    : null;

  const specs = [
    { label: "Ürün Kodu", value: product.productCode },
    { label: "Malzeme", value: product.material },
    { label: "Ölçüler", value: product.dimensions },
    {
      label: "Kategori",
      value:
        product.categories.map((category) => category.name).join(", ") ||
        undefined,
      href: product.categories[0]
        ? `/kategori/${product.categories[0].slug}`
        : undefined,
    },
  ].filter((spec) => spec.value);

  // Satın alma kararını etkileyen bilgiler düğmenin hemen altında durur.
  const promises = [
    { label: "Üretim süresi", value: product.productionTime },
    { label: "Teslimat", value: product.deliveryInformation },
    { label: texts["homepage.trust4Title"], value: texts["homepage.trust4Desc"] },
  ].filter((item) => item.value);

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.productCode,
    description: product.shortDescription ?? product.description ?? undefined,
    category: product.categories.map((category) => category.name).join(", ") || undefined,
    offers: {
      "@type": "Offer",
      price: Number(discountPrice ?? product.price).toFixed(2),
      priceCurrency: settings.currency || "TRY",
      availability: "https://schema.org/InStock",
      ...(siteUrl ? { url: `${siteUrl}/urun/${product.slug}` } : {}),
    },
  };

  return (
    <div className="pb-20 lg:pb-0">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      {/* Mobil sabit eylem çubuğu */}
      <MobileActionBar
        productId={product.id}
        waLink={waLink}
        price={formatPrice(discountPrice ?? product.price)}
      />

      <div className="wrap grid gap-x-16 pb-12 sm:pt-6 lg:grid-cols-[7fr_5fr] lg:pt-10 lg:pb-14">
        <ProductGallery
          images={product.images.map((image) => ({
            id: image.id,
            url: image.url,
            altText: image.altText,
          }))}
          productName={name}
        />

        <div className="mt-6 lg:mt-0">
          <div className="lg:sticky lg:top-28">
            <nav
              aria-label="Konum"
              className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground"
            >
              <Link href="/urunler" className="py-2 underline-offset-4 hover:underline">
                Ürünler
              </Link>
              {product.categories[0] && (
                <>
                  <ChevronRight aria-hidden="true" className="size-3.5" />
                  <Link
                    href={`/kategori/${product.categories[0].slug}`}
                    className="py-2 underline-offset-4 hover:underline"
                  >
                    {product.categories[0].name}
                  </Link>
                </>
              )}
            </nav>

            <h1 className="mt-1 font-heading text-5xl leading-[0.95] font-medium xl:text-6xl">
              {name}
            </h1>
            {product.shortDescription && (
              <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
                {product.shortDescription}
              </p>
            )}

            <p className="mt-6 flex flex-wrap items-baseline gap-x-4 gap-y-1 tabular-nums">
              <span
                className={`font-heading text-4xl font-semibold ${discountPrice ? "text-accent" : ""}`}
              >
                {formatPrice(discountPrice ?? product.price)}
              </span>
              {discountPrice && (
                <>
                  <s className="text-lg text-muted-foreground">{formatPrice(product.price)}</s>
                  {percent !== null && <span className="font-semibold">%{percent} indirim</span>}
                </>
              )}
            </p>

            <div className="mt-6">
              <AddToCart productId={product.id} />
            </div>
            {waLink && (
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex rounded-xl h-13 w-full items-center justify-center gap-2 border border-foreground font-semibold transition-colors hover:bg-primary hover:text-primary-foreground"
              >
                <MessageCircle aria-hidden="true" className="size-5" />
                WhatsApp&apos;tan sorun
              </a>
            )}

            {promises.length > 0 && (
              <dl className="mt-8 border-t border-foreground">
                {promises.map((item) => (
                  <div
                    key={item.label}
                    className="grid grid-cols-[8rem_1fr] gap-4 border-b border-border py-3.5"
                  >
                    <dt className="font-heading text-lg leading-6 font-semibold">{item.label}</dt>
                    <dd className="min-w-0 break-words">{item.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </div>

      <section className="wrap grid gap-x-16 gap-y-10 pb-16 lg:grid-cols-[7fr_5fr] lg:pb-24">
        {product.description && (
          <div>
            <h2 className="font-heading text-4xl leading-none font-medium sm:text-5xl">
              Ürün hakkında
            </h2>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed whitespace-pre-line">
              {product.description}
            </p>
          </div>
        )}
        <dl className="self-start border-t border-foreground">
          {specs.map((spec) => (
            <div
              key={spec.label}
              className="grid grid-cols-[8rem_1fr] gap-4 border-b border-border py-3.5"
            >
              <dt className="text-muted-foreground">{spec.label}</dt>
              <dd className="min-w-0 font-medium break-words">
                {spec.href ? (
                  <Link href={spec.href} className="underline-offset-4 hover:underline">
                    {spec.value}
                  </Link>
                ) : (
                  spec.value
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {pieces.length > 0 && <RoomPlan pieces={pieces} />}

      <div className="border-t border-border">
        <ProductGridSection
          heading="Yanına yakışanlar"
          linkLabel="Tüm ürünler"
          products={related.map(toProductCardData)}
        />
      </div>
    </div>
  );
}
