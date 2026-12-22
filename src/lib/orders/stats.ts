import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { OrderStatus } from "@/generated/prisma/enums";
import { dayStart, estimatedReadyDate } from "@/lib/business-days";
import { prisma } from "@/lib/prisma";

/** Kesinleşmiş sayılan siparişler: onaylanmış veya ödenmiş, iptal edilmemiş. */
export const CONFIRMED_STATUSES: OrderStatus[] = [
  "APPROVED",
  "PAID",
  "IN_PRODUCTION",
  "READY",
  "SHIPPED",
  "COMPLETED",
];

const OPEN_PRODUCTION: OrderStatus[] = ["APPROVED", "PAID", "IN_PRODUCTION"];

export async function getSalesSummary(from: Date, to: Date) {
  const range = { gte: from, lt: to };
  const [created, confirmed, paid] = await Promise.all([
    prisma.order.count({ where: { createdAt: range, status: { not: "CANCELLED" } } }),
    prisma.order.aggregate({
      where: { createdAt: range, status: { in: CONFIRMED_STATUSES } },
      _count: true,
      _sum: { total: true },
    }),
    prisma.order.aggregate({
      where: { paidAt: range, status: { not: "CANCELLED" } },
      _count: true,
      _sum: { total: true },
    }),
  ]);
  return {
    created,
    confirmed: { count: confirmed._count, total: Number(confirmed._sum.total ?? 0) },
    paid: { count: paid._count, total: Number(paid._sum.total ?? 0) },
  };
}

const queueSelect = {
  id: true,
  orderNumber: true,
  customerFirstName: true,
  customerLastName: true,
  total: true,
  status: true,
  createdAt: true,
} satisfies Prisma.OrderSelect;

/** Birinin ilgilenmesi gereken siparişler; panel ve bot aynı listeyi gösterir. */
export async function getWorkQueue(now = new Date()) {
  const [toApprove, awaitingTransfer, toStart, ready, inProduction] = await Promise.all([
    prisma.order.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
      select: queueSelect,
    }),
    // Kart ödemesini yarıda bırakanların ödeme kaydı olur; onlar iş değildir.
    prisma.order.findMany({
      where: { status: "PAYMENT_PENDING", payments: { none: {} } },
      orderBy: { createdAt: "asc" },
      select: queueSelect,
    }),
    prisma.order.findMany({
      where: { status: "PAID" },
      orderBy: { createdAt: "asc" },
      select: queueSelect,
    }),
    prisma.order.findMany({
      where: { status: "READY" },
      orderBy: { createdAt: "asc" },
      select: queueSelect,
    }),
    prisma.order.findMany({
      where: { status: { in: OPEN_PRODUCTION } },
      orderBy: { createdAt: "asc" },
      select: {
        ...queueSelect,
        paidAt: true,
        items: { select: { product: { select: { productionTime: true } } } },
      },
    }),
  ]);
  const today = dayStart(now);
  const late = inProduction
    .map((order) => ({ ...order, due: estimatedReadyDate(order) }))
    .filter((order): order is typeof order & { due: Date } => order.due !== null && order.due < today)
    .sort((a, b) => a.due.getTime() - b.due.getTime());

  return { toApprove, awaitingTransfer, toStart, ready, late };
}
