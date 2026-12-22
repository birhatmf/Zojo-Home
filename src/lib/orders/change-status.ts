import "server-only";

import type { OrderStatus } from "@/generated/prisma/enums";
import { recordAudit } from "@/lib/audit";
import type { AdminSession } from "@/lib/auth";
import { ORDER_STATUS_LABELS } from "@/lib/order-status";
import { canTransition } from "@/lib/order-transitions";
import { prisma } from "@/lib/prisma";

export type StatusActor =
  | { admin: AdminSession }
  /** Telegram botundan gelen değişiklik; kullanıcı adı geçmişe yazılır. */
  | { telegramUser: string };

export type ChangeStatusResult =
  | { ok: true; changed: boolean; orderNumber: string }
  | { ok: false; error: string };

/**
 * Sipariş durumunu değiştiren tek yer: panel ve Telegram botu aynı geçiş
 * kurallarına ve geçmiş kaydına uyar. Müşteri e-postasını çağıran gönderir
 * (`notifyOrderStatusChanged`), çünkü yanıttan sonra (`after`) çalışmalıdır.
 */
export async function changeOrderStatus(
  orderId: string,
  status: OrderStatus,
  actor: StatusActor,
  options: { cancelReason?: string } = {},
): Promise<ChangeStatusResult> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { orderNumber: true, status: true, adminNote: true, paidAt: true, productionStage: true },
  });
  if (!order) return { ok: false, error: "Sipariş bulunamadı." };
  if (order.status === status) return { ok: true, changed: false, orderNumber: order.orderNumber };

  if (!canTransition(order.status, status)) {
    return {
      ok: false,
      error: `"${ORDER_STATUS_LABELS[order.status]}" durumundan "${ORDER_STATUS_LABELS[status]}" durumuna geçilemez.`,
    };
  }
  const reason = options.cancelReason?.trim();
  if (status === "CANCELLED" && !reason) return { ok: false, error: "İptal nedeni gerekli." };

  const note = reason ? `İptal nedeni: ${reason}` : null;
  // Durum koşulu: aynı anda panelden ve Telegram'dan gelen iki değişiklikten
  // yalnızca biri uygulanır, müşteriye iki farklı e-posta gitmez.
  const updated = await prisma.order.updateMany({
    where: { id: orderId, status: order.status },
    data: {
      status,
      ...(note ? { adminNote: order.adminNote ? `${order.adminNote}\n${note}` : note } : {}),
      // Havale elle onaylandığında da ödeme tarihi kayıtlı olsun.
      ...(status === "PAID" && !order.paidAt ? { paidAt: new Date() } : {}),
      // Üretime alınan sipariş üretim hattında da görünsün.
      ...(status === "IN_PRODUCTION" && !order.productionStage ? { productionStage: "QUEUED" } : {}),
      ...(status === "SHIPPED" && order.productionStage ? { productionStage: "SHIPPED" } : {}),
      ...("admin" in actor ? { lastEditedById: actor.admin.id } : {}),
      lastEditedAt: new Date(),
    },
  });
  if (updated.count === 0) {
    return { ok: false, error: "Sipariş bu sırada değişti. Yenileyip tekrar deneyin." };
  }

  const via = "telegramUser" in actor ? ` (Telegram: ${actor.telegramUser})` : "";
  await recordAudit({
    actor: "admin" in actor ? actor.admin : null,
    action: "STATUS_CHANGE",
    entityType: "Order",
    entityId: orderId,
    summary: reason
      ? `${order.orderNumber} iptal edildi: ${reason}${via}`
      : `${order.orderNumber}: ${ORDER_STATUS_LABELS[order.status]} → ${ORDER_STATUS_LABELS[status]}${via}`,
    metadata: { from: order.status, to: status, ...(reason ? { reason } : {}) },
  });

  return { ok: true, changed: true, orderNumber: order.orderNumber };
}
