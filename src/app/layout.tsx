import type { Metadata } from "next";
import { Hanken_Grotesk, Ysabeau_Office } from "next/font/google";
import "./globals.css";
import { getSiteSettings } from "@/lib/settings";

const body = Hanken_Grotesk({
  variable: "--font-body",
  subsets: ["latin", "latin-ext"],
});

const display = Ysabeau_Office({
  variable: "--font-display",
  subsets: ["latin", "latin-ext"],
});

export async function generateMetadata(): Promise<Metadata> {
  let siteName = "Pink Home";
  let description =
    "El işçiliği, doğal malzemeler ve zamansız tasarımlarla butik ahşap mobilya üretimi.";
  let faviconUrl: string | undefined;
  let ogImageUrl: string | undefined;
  let titleTemplate = `%s | ${siteName}`;

  try {
    const settings = await getSiteSettings();
    if (settings.siteName) siteName = settings.siteName;
    if (settings.seoDescription || settings.siteDescription) {
      description = settings.seoDescription || settings.siteDescription;
    }
    if (settings.faviconUrl) faviconUrl = settings.faviconUrl;
    if (settings.seoOgImage) ogImageUrl = settings.seoOgImage;
    if (settings.seoTitleTemplate) titleTemplate = settings.seoTitleTemplate;
  } catch {
    // DB erişilemezse varsayılan metadata kullanılır
  }

  return {
    title: {
      default: siteName,
      template: titleTemplate,
    },
    description,
    openGraph: {
      title: siteName,
      description,
      ...(ogImageUrl ? { images: [{ url: ogImageUrl }] } : {}),
    },
    ...(faviconUrl ? { icons: { icon: faviconUrl } } : {}),
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="tr"
      className={`${body.variable} ${display.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
