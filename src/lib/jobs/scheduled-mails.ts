import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { turkeyHour } from "@/lib/business-days";
import { isMailEnabled } from "@/lib/email/mailer";
import { sendScheduledOrderEmail } from "@/lib/email/order-notifications";
import { isAutoMailOn, type AutoMailKey } from "@/lib/notification-settings";
import { prisma } from "@/lib/prisma";

const DAY_MS = 86_400_000;
const MAX_ATTEMPTS = 3;
const BATCH = 20;

type Rule = {
  setting: AutoMailKey;
  type: "PAYMENT_REMINDER" | "REVIEW_REQUEST";
  /** Bu mail gönderildikten sonra beklenir. */
  after: string;
  /** Üst sınır, özellik ilk açıldığında eski siparişlere mail yağmasını önler. */
  days: [min: number, max: number];
  status: Prisma.OrderWhereInput["status"];
};

const RULES: Rule[] = [
  {
    setting: "mailPaymentReminder",
    type: "PAYMENT_REMINDER",
    after: "PAYMENT_PENDING",
    days: [2, 5],
    status: "PAYMENT_PENDING",
  },
  {
    setting: "mailReviewRequest",
    type: "REVIEW_REQUEST",
    after: "COMPLETED",
    days: [5, 10],
    status: "COMPLETED",
  },
];

/** Saatte bir çalışır; aynı sipariş ve tür için tek mail gider (OrderEmail). */
export async function runScheduledMails(now = new Date()): Promise<number> {
  const hour = turkeyHour(now);
  if (!isMailEnabled() || hour < 10 || hour >= 19) return 0;

  const rows = await prisma.siteSetting.findMany();
  const settings = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  let sent = 0;

  for (const rule of RULES) {
    if (!isAutoMailOn(settings, rule.setting)) continue;
    const orders = await prisma.order.findMany({
      where: {
        status: rule.status,
        email: { not: null },
        emails: {
          some: {
            type: rule.after,
            status: "SENT",
            sentAt: {
              lte: new Date(now.getTime() - rule.days[0] * DAY_MS),
              gte: new Date(now.getTime() - rule.days[1] * DAY_MS),
            },
          },
          none: {
            type: rule.type,
            OR: [{ status: { in: ["SENT", "SKIPPED"] } }, { attempts: { gte: MAX_ATTEMPTS } }],
          },
        },
      },
      select: { id: true },
      take: BATCH,
    });
    for (const order of orders) {
      if ((await sendScheduledOrderEmail(order.id, rule.type)).ok) sent++;
    }
  }
  return sent;
}
