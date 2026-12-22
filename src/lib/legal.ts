import "server-only";

import { prisma } from "@/lib/prisma";

// Yasal metin kabul anında hangi versiyon geçerliydi? KVKK uyumu için
// sayfanın updatedAt'i + slug + title bilgisi snapshot olarak kaydedilir.
// Aktif olmayan sayfalar dahil edilmez çünkü müşteri onlara tıklayamaz.
const LEGAL_SLUGS = [
  "on-bilgilendirme",
  "mesafeli-satis-sozlesmesi",
  "kvkk",
  "gizlilik-politikasi",
  "teslimat-ve-iade",
] as const;

export type LegalSnapshot = {
  slug: (typeof LEGAL_SLUGS)[number];
  title: string;
  version: string; // updatedAt ISO
  // Siparişe göre doldurulmuş metin. Sayfa sonradan değişse de müşterinin
  // kabul ettiği metin sipariş belgesinde aynen görünür.
  content?: string;
};

export async function getActiveLegalSnapshot(): Promise<Required<LegalSnapshot>[]> {
  const pages = await prisma.cmsPage.findMany({
    where: {
      slug: { in: [...LEGAL_SLUGS] },
      active: true,
    },
    select: { slug: true, title: true, updatedAt: true, content: true },
  });
  // Belgede her zaman aynı sırada görünsünler.
  pages.sort(
    (a, b) =>
      LEGAL_SLUGS.indexOf(a.slug as LegalSnapshot["slug"]) -
      LEGAL_SLUGS.indexOf(b.slug as LegalSnapshot["slug"]),
  );
  return pages.map((page) => ({
    slug: page.slug as LegalSnapshot["slug"],
    title: page.title,
    version: page.updatedAt.toISOString(),
    content: page.content,
  }));
}
