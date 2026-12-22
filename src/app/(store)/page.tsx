import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";

import { CategoryIndex } from "@/components/storefront/category-index";
import { FaqSection } from "@/components/storefront/faq-section";
import { HeroSlider } from "@/components/storefront/hero-slider";
import { ProductGridSection } from "@/components/storefront/product-grid-section";
import { ProcessSection } from "@/components/storefront/process-section";
import { ShowcaseSection } from "@/components/storefront/showcase-section";
import { SmartImage } from "@/components/storefront/smart-image";
import { TrustBar } from "@/components/storefront/trust-bar";
import { whatsappUrl } from "@/lib/format";
import { toProductCardData } from "@/lib/product";
import { getSiteSettings } from "@/lib/settings";
import { getStorefrontTexts } from "@/lib/storefront-text";
import { safeJsonLd } from "@/lib/utils";
import {
  getCategoryIndex,
  getDiscountedProducts,
  getFeaturedProducts,
  getNewestProducts,
  getShowcaseProducts,
} from "@/services/catalog.service";
import {
  getActiveHeroSlides,
  getHomepageContent,
} from "@/services/content.service";

export default async function HomePage() {
  const [content, settings, slides, texts, categories, featured, showcase, discounted, newest] =
    await Promise.all([
      getHomepageContent(),
      getSiteSettings(),
      getActiveHeroSlides(),
      getStorefrontTexts(),
      getCategoryIndex(),
      getFeaturedProducts(),
      getShowcaseProducts(6),
      getDiscountedProducts(12),
      getNewestProducts(20),
    ]);

  // Aynı ürün ana sayfada iki kez görünmez: üstteki bölüm önceliklidir.
  const shown = new Set([...featured, ...showcase].map((product) => product.id));
  const take = (products: typeof newest, limit: number) =>
    products
      .filter((product) => !shown.has(product.id))
      .slice(0, limit)
      .map((product) => {
        shown.add(product.id);
        return toProductCardData(product);
      });
  const discountedCards = take(discounted, 4);
  const newestCards = take(newest, 4);

  const waLink = settings.whatsapp
    ? whatsappUrl(
        settings.whatsapp,
        "Merhaba, özel üretim bir proje hakkında görüşmek istiyorum.",
      )
    : null;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const siteName = settings.siteName || "Pink Home";
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: siteName,
        ...(siteUrl ? { url: siteUrl } : {}),
        ...(settings.logoUrl ? { logo: settings.logoUrl } : {}),
        ...(settings.phone || settings.email
          ? {
              contactPoint: [
                {
                  "@type": "ContactPoint",
                  contactType: "customer service",
                  ...(settings.phone ? { telephone: settings.phone } : {}),
                  ...(settings.email ? { email: settings.email } : {}),
                },
              ],
            }
          : {}),
      },
      {
        "@type": "WebSite",
        name: siteName,
        ...(siteUrl ? { url: siteUrl } : {}),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(structuredData) }}
      />
      {/* Hero — slider varsa heroActive'ten bağımsız gösterilir;
          heroActive yalnızca klasik hero bölümünü kontrol eder */}
      {slides.length > 0 ? (
        <HeroSlider
          slides={slides.map((slide) => ({
            id: slide.id,
            title: slide.title,
            subtitle: slide.subtitle,
            description: slide.description,
            imageUrl: slide.imageUrl,
            ctaLabel: slide.ctaLabel,
            ctaUrl: slide.ctaUrl,
          }))}
        />
      ) : (
        content?.heroActive !== false && (
          <section className="bg-primary text-primary-foreground">
            <div className="wrap grid items-center gap-10 py-16 lg:grid-cols-2 lg:py-28">
              <div className={content?.heroAlignment === "center" ? "text-center lg:col-span-2" : ""}>
                {content?.heroSubtitle && <p className="text-petal">{content.heroSubtitle}</p>}
                <h1 className="mt-3 font-heading text-5xl leading-[0.95] font-medium sm:text-7xl">
                  {content?.heroTitle || "Doğal Ahşabın Zamansız Formu"}
                </h1>
                {(content?.heroDescription || settings.siteDescription) && (
                  <p
                    className={`mt-6 max-w-lg text-lg leading-relaxed text-primary-foreground/80 ${
                      content?.heroAlignment === "center" ? "mx-auto" : ""
                    }`}
                  >
                    {content?.heroDescription || settings.siteDescription}
                  </p>
                )}
                <div
                  className={`mt-8 flex flex-wrap items-center gap-3 ${
                    content?.heroAlignment === "center" ? "justify-center" : ""
                  }`}
                >
                  {content?.heroCtaLabel && content.heroCtaUrl && (
                    <Link
                      href={content.heroCtaUrl}
                      className="inline-flex rounded-xl min-h-13 items-center gap-3 bg-primary-foreground px-6 font-semibold text-primary transition-colors hover:bg-petal"
                    >
                      {content.heroCtaLabel}
                      <ArrowRight aria-hidden="true" className="size-4" />
                    </Link>
                  )}
                  {content?.heroCtaSecondaryLabel && content.heroCtaSecondaryUrl && (
                    <Link
                      href={content.heroCtaSecondaryUrl}
                      className="inline-flex min-h-13 items-center px-6 font-semibold underline-offset-4 hover:text-petal hover:underline"
                    >
                      {content.heroCtaSecondaryLabel}
                    </Link>
                  )}
                </div>
              </div>
              {(content?.heroImageDesktop || content?.heroImageMobile) && (
                <div className="relative aspect-[4/3] overflow-hidden rounded-3xl">
                  <SmartImage
                    src={content.heroImageDesktop || content.heroImageMobile}
                    alt={content.heroTitle || ""}
                    sizes="(min-width: 1024px) 50vw, 100vw"
                    priority
                  />
                </div>
              )}
            </div>
          </section>
        )
      )}

      <TrustBar texts={texts} />

      <ProductGridSection
        heading={texts["homepage.featuredHeading"]}
        linkLabel={texts["homepage.allProducts"]}
        products={featured.map(toProductCardData)}
        lead
      />

      <ShowcaseSection
        heading={texts["homepage.showcaseHeading"]}
        linkLabel={texts["homepage.allProducts"]}
        products={showcase}
      />

      {categories.length > 0 && (
        <CategoryIndex heading={texts["homepage.categoriesHeading"]} items={categories} />
      )}

      <ProcessSection
        story={{
          title: content?.storyTitle ?? null,
          description: content?.storyDescription ?? null,
          image: content?.storyImage ?? null,
        }}
      />

      <ProductGridSection
        heading={texts["homepage.discountsHeading"]}
        products={discountedCards}
      />

      <ProductGridSection
        heading={texts["homepage.newestHeading"]}
        linkLabel={texts["homepage.allProducts"]}
        products={newestCards}
      />

      {/* Özel üretim çağrısı */}
      {(content?.customProductionTitle || waLink) && (
        <section className="bg-accent text-accent-foreground">
          <div className="wrap grid items-end gap-x-16 gap-y-8 py-16 lg:grid-cols-[7fr_5fr] lg:py-28">
            <h2 className="font-heading text-5xl leading-[0.95] font-medium sm:text-7xl">
              {content?.customProductionTitle || "Özel Üretim Projeleriniz İçin"}
            </h2>
            <div>
              {content?.customProductionDescription && (
                <p className="max-w-lg text-lg leading-relaxed">
                  {content.customProductionDescription}
                </p>
              )}
              {waLink && (
                <a
                  href={waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 inline-flex rounded-xl min-h-13 items-center gap-3 bg-accent-foreground px-6 font-semibold text-accent transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  <MessageCircle aria-hidden="true" className="size-5" />
                  {content?.customProductionButtonLabel || "WhatsApp'tan Yazın"}
                </a>
              )}
            </div>
          </div>
        </section>
      )}

      <FaqSection />
    </>
  );
}
