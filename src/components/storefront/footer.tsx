import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";

import plateMobile from "@/assets/footer/tezgah-mobil.webp";
import plateWide from "@/assets/footer/tezgah-genis.webp";
import { mapsUrl, telUrl, whatsappUrl } from "@/lib/format";
import { getSiteSettings } from "@/lib/settings";
import { getStorefrontText } from "@/lib/storefront-text";
import { getFooterLinkGroups } from "@/services/content.service";
import { CookiePreferencesLink } from "@/components/storefront/cookie-preferences-link";

const socials = [
  { key: "instagram", label: "Instagram" },
  { key: "facebook", label: "Facebook" },
  { key: "youtube", label: "YouTube" },
] as const;

// Gravür: rendeden çıkan talaş buluta dönüşür, bulutun içinde bitmiş takım durur.
function FooterPlate() {
  const common = { alt: "", loading: "lazy" as const };
  const { props: wide } = getImageProps({ ...common, src: plateWide, sizes: "(min-width: 1920px) 1920px, 100vw" });
  const { props: mobile } = getImageProps({ ...common, src: plateMobile, sizes: "100vw" });
  return (
    <picture>
      <source media="(min-width: 768px)" srcSet={wide.srcSet} sizes={wide.sizes} width={wide.width} height={wide.height} />
      <img {...mobile} alt="" className="mx-auto -mt-2 h-auto w-full max-w-[34rem] mask-[linear-gradient(to_bottom,transparent,black_16%,black_80%,transparent)] md:-mt-[5vw] md:max-w-[120rem]" />
    </picture>
  );
}

export async function Footer() {
  const [settings, groups, contactHeading] = await Promise.all([
    getSiteSettings(),
    getFooterLinkGroups(),
    getStorefrontText("footer.contactHeading"),
  ]);

  const siteName = settings.siteName || "Pink Home";

  const parsedFooterLogoHeight = Number.parseInt(settings.footerLogoHeight ?? "", 10);
  const footerLogoHeight = Number.isFinite(parsedFooterLogoHeight)
    ? Math.min(200, Math.max(16, parsedFooterLogoHeight))
    : 96;

  const address = settings.address !== "-" ? settings.address : "";
  const mapHref = mapsUrl(address, settings.mapUrl);

  // ETK gereği footer'da yer alması gereken şirket künyesi.
  const imprint = [
    settings.companyLegalName,
    settings.mersisNo && `MERSİS: ${settings.mersisNo}`,
    settings.taxOffice && settings.taxNumber
      ? `VD: ${settings.taxOffice} / ${settings.taxNumber}`
      : settings.taxNumber
        ? `Vergi No: ${settings.taxNumber}`
        : settings.taxOffice
          ? `Vergi Dairesi: ${settings.taxOffice}`
          : "",
    settings.kepAddress && `KEP: ${settings.kepAddress}`,
  ].filter(Boolean) as string[];

  // Bilgi girilmemişse boş başlık göstermeyiz.
  const hasPaymentInfo = Boolean(
    settings.paymentLogosUrl || settings.paymentProvider || settings.etbisUrl || settings.etbisQrUrl,
  );

  return (
    <footer className="relative mt-auto overflow-hidden bg-blush text-foreground">
      <div className="relative z-10">
        <div className={`wrap grid gap-10 pt-16 pb-10 sm:grid-cols-2 ${hasPaymentInfo ? "lg:grid-cols-[1.1fr_1.7fr_1.1fr_1fr]" : "lg:grid-cols-[1.2fr_1.7fr_1.1fr]"}`}>
          <div>
            <div className="font-heading text-5xl font-semibold">
              {settings.footerLogoUrl ? (
                <Image
                  src={settings.footerLogoUrl}
                  alt={siteName}
                  width={Math.round(footerLogoHeight * 3.56)}
                  height={footerLogoHeight}
                  style={{ height: `${footerLogoHeight}px` }}
                  className="w-auto object-contain brightness-0"
                />
              ) : (
                settings.siteShortName || siteName
              )}
            </div>
            {settings.siteDescription && (
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-foreground/75">
                {settings.siteDescription}
              </p>
            )}
            {settings.instagram || settings.facebook || settings.youtube ? (
              <div className="mt-6 flex items-center gap-5">
                {socials.map(
                  ({ key, label }) =>
                    settings[key] && (
                      <a
                        key={key}
                        href={settings[key]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-foreground/80 transition-colors hover:text-foreground"
                      >
                        {label}
                      </a>
                    ),
                )}
              </div>
            ) : null}
          </div>

          {groups.length > 0 && (
            <div className="flex flex-wrap gap-x-14 gap-y-8">
              {groups.map((group) => (
                <div key={group.id}>
                  <p className="font-heading text-xl font-semibold">{group.title}</p>
                  <ul className={`mt-3 ${group.links.length > 5 ? "columns-2 gap-x-10" : ""}`}>
                    {group.links.map((link) => (
                      <li key={link.id} className="break-inside-avoid pb-2.5">
                        <Link
                          href={link.url}
                          prefetch={false}
                          className="text-sm text-foreground/80 transition-colors hover:text-foreground"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          <div>
            <p className="font-heading text-xl font-semibold">{contactHeading}</p>
            <ul className="mt-3 space-y-3 text-sm text-foreground/75">
              {address && (
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 size-4 shrink-0" />
                  {mapHref ? (
                    <a
                      href={mapHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-colors hover:text-foreground"
                    >
                      {address}
                    </a>
                  ) : (
                    <span>{address}</span>
                  )}
                </li>
              )}
              {settings.phone && (
                <li>
                  <a href={telUrl(settings.phone)} className="flex items-center gap-2.5 transition-colors hover:text-foreground">
                    <Phone className="size-4 shrink-0" />
                    <span>{settings.phone}</span>
                  </a>
                </li>
              )}
              {settings.whatsapp && (
                <li>
                  <a
                    href={whatsappUrl(settings.whatsapp, "Merhaba, bilgi almak istiyorum.")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2.5 transition-colors hover:text-foreground"
                  >
                    <MessageCircle className="size-4 shrink-0" />
                    <span>WhatsApp: {settings.whatsapp}</span>
                  </a>
                </li>
              )}
              {settings.email && (
                <li>
                  <a href={`mailto:${settings.email}`} className="flex items-center gap-2.5 transition-colors hover:text-foreground">
                    <Mail className="size-4 shrink-0" />
                    <span>{settings.email}</span>
                  </a>
                </li>
              )}
              {settings.workingHours && (
                <li className="text-foreground/75">{settings.workingHours}</li>
              )}
            </ul>
          </div>

          {hasPaymentInfo && (
          <div>
            <p className="font-heading text-xl font-semibold">Güvenli Alışveriş</p>
            <div className="mt-3 space-y-4">
              {settings.paymentLogosUrl && (
                <div>
                  <Image
                    src={settings.paymentLogosUrl}
                    alt={settings.paymentProvider
                      ? `${settings.paymentProvider} ile güvenli ödeme`
                      : "Kabul edilen ödeme yöntemleri"}
                    width={220}
                    height={40}
                    className="h-auto w-[180px] object-contain"
                  />
                </div>
              )}
              {settings.paymentProvider && (
                <p className="text-xs text-foreground/75">
                  Ödemeler {settings.paymentProvider} altyapısı ve 3D Secure ile
                  güvenle alınır.
                </p>
              )}
              {settings.etbisUrl || settings.etbisQrUrl ? (
                <div className="flex items-center gap-3">
                  {settings.etbisQrUrl && (
                    <Image
                      src={settings.etbisQrUrl}
                      alt="ETBİS kayıt doğrulama karekodu"
                      width={64}
                      height={64}
                      className="size-16 rounded bg-white p-1"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-medium">ETBİS Kaydı</p>
                    {settings.etbisUrl && (
                      <a
                        href={settings.etbisUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-foreground/80 underline-offset-4 transition-colors hover:text-foreground hover:underline"
                      >
                        Doğrulama bilgilerini görüntüle
                      </a>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
          )}
        </div>

        <div className="wrap">
          {imprint.length > 0 && (
            <p className="text-xs text-foreground/75">{imprint.join(" · ")}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2">
            <p className="text-xs text-foreground/75">
              {settings.footerCopyright || `© ${new Date().getFullYear()} ${siteName}`}
            </p>
            <CookiePreferencesLink className="text-xs text-foreground/80 underline-offset-4 transition-colors hover:text-foreground hover:underline" />
          </div>
        </div>
      </div>

      <FooterPlate />
    </footer>
  );
}
