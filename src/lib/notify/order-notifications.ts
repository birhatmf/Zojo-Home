import "server-only";

import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";

import { isTelegramEnabled, sendTelegramMessage } from "./telegram";
import { orderKeyboard } from "./telegram-bot";
import { buildNewOrderTelegramMessage, type TelegramEvent } from "./telegram-message";

/**
 * Havale talebi oluşturulunca ("created") ya da kart ödemesi onaylanınca
 * ("paid") çağrılır. Kart siparişi ödenmeden bildirilmez. Hata siparişi
 * etkilemez. Aynı sipariş için yalnızca bir bildirim gönderilir:
 * `telegramNotifiedAt` atomik olarak claim edilir, gönderim başarısız olursa
 * claim geri alınır.
 */
export async function notifyNewOrderTelegram(
  orderId: string,
  event: TelegramEvent = "created",
): Promise<void> {
  if (!isTelegramEnabled()) return;

  const claimedAt = new Date();
  try {
    const claim = await prisma.order.updateMany({
      where: { id: orderId, telegramNotifiedAt: null },
      data: { telegramNotifiedAt: claimedAt },
    });
    if (claim.count === 0) return;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        payments: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { installment: true },
        },
      },
    });
    if (!order) return;

    const settings = await getSiteSettings();
    await sendTelegramMessage(
      buildNewOrderTelegramMessage(order, settings, event),
      // Komutlar açılmamışken düğmeler çalışmaz, o yüzden gösterilmez.
      settings.telegramCommands === "true" ? orderKeyboard(order) : undefined,
    );
  } catch (error) {
    await prisma.order
      .updateMany({
        where: { id: orderId, telegramNotifiedAt: claimedAt },
        data: { telegramNotifiedAt: null },
      })
      .catch(() => undefined);
    console.error(
      `[telegram] yeni sipariş bildirimi gönderilemedi (${orderId})`,
      error,
    );
  }
}
