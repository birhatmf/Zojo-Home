import "server-only";

import { sanitizeCmsContent } from "@/lib/cms";
import { getActiveLegalSnapshot, type LegalSnapshot } from "@/lib/legal";
import { fillContract } from "@/lib/legal-fill";
import { getOrderNoteTemplates } from "@/lib/order";
import { orderAddress, PAYMENT_LABELS, toContractData } from "@/lib/orders/contract-data";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";

/** Müşterinin indirdiği belgenin adresi; durum sayfasıyla aynı anahtar gerekir. */
export function orderDocumentPath(order: { orderNumber: string; accessToken: string }): string {
  return `/api/orders/document?${new URLSearchParams({
    order: order.orderNumber,
    token: order.accessToken,
  })}`;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** Sipariş özeti + sipariş koşulları + kabul edilen sözleşmeler. */
export async function getOrderDocument(orderNumber: string, accessToken: string) {
  const order = await prisma.order.findFirst({
    where: { orderNumber, accessToken },
    include: {
      items: {
        include: {
          product: {
            select: {
              material: true,
              dimensions: true,
              productionTime: true,
              images: {
                orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }],
                take: 1,
                select: { url: true },
              },
            },
          },
        },
      },
      payments: {
        where: { status: "PAID" },
        orderBy: { paidAt: "desc" },
        take: 1,
        select: { installment: true, authCode: true },
      },
      _count: { select: { payments: true } },
    },
  });
  if (!order) return null;

  const [settings, bankAccounts, currentNotes, currentLegal] = await Promise.all([
    getSiteSettings(),
    prisma.bankAccount.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    getOrderNoteTemplates(),
    getActiveLegalSnapshot(),
  ]);

  const terms = record(order.acceptedTerms);
  const method =
    terms.paymentMethod === "CARD" || terms.paymentMethod === "TRANSFER"
      ? terms.paymentMethod
      : order._count.payments > 0
        ? "CARD"
        : "TRANSFER";
  const contractData = toContractData(
    order,
    order.items.map((item) => ({
      name: item.productName,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      ...item.product,
    })),
    PAYMENT_LABELS[method],
  );

  // Eski siparişlerde metnin kendisi saklanmamış; yalnızca sürümü var. O durumda
  // güncel metin kullanılır ve sürüm farklıysa belgede açıkça belirtilir.
  const accepted = Array.isArray(order.acceptedLegal)
    ? (order.acceptedLegal as unknown as LegalSnapshot[])
    : [];
  const contracts = (accepted.length > 0 ? accepted : currentLegal).flatMap((entry) => {
    const current = currentLegal.find((page) => page.slug === entry.slug);
    const stored = accepted.length > 0 ? entry.content : undefined;
    const content = stored ?? (current && fillContract(current.content, contractData));
    if (!content) return [];
    return {
      title: entry.title,
      html: sanitizeCmsContent(content),
      outdated: stored === undefined && current?.version !== entry.version,
    };
  });

  return {
    order,
    settings,
    bankAccounts,
    contracts,
    address: orderAddress(order),
    details: contractData.items.map((item) => item.details),
    /** Her kalemin kapak fotoğrafı (yoksa null); sıra `order.items` ile aynı. */
    photos: order.items.map((item) => item.product?.images[0]?.url ?? null),
    paymentLabel: PAYMENT_LABELS[method],
    acceptedAt: typeof terms.acceptedAt === "string" ? new Date(terms.acceptedAt) : null,
    notes: Array.isArray(terms.orderNotes)
      ? terms.orderNotes.filter((note): note is string => typeof note === "string")
      : currentNotes,
  };
}

export type OrderDocument = NonNullable<Awaited<ReturnType<typeof getOrderDocument>>>;
