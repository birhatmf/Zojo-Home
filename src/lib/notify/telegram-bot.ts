import "server-only";

import { after } from "next/server";
import { z } from "zod";

import type { OrderStatus } from "@/generated/prisma/enums";
import { recordAudit } from "@/lib/audit";
import { dayStart, estimatedReadyDate } from "@/lib/business-days";
import { notifyOrderStatusChanged } from "@/lib/email/order-notifications";
import { escapeHtml, formatTRY } from "@/lib/email/render";
import { formatDate, ORDER_STATUS_LABELS } from "@/lib/order-status";
import { allowedNextStatuses, canTransition } from "@/lib/order-transitions";
import { changeOrderStatus } from "@/lib/orders/change-status";
import { getOrderDocument } from "@/lib/orders/document";
import { renderOrderPdf } from "@/lib/orders/order-pdf";
import { getSalesSummary, getWorkQueue } from "@/lib/orders/stats";
import { prisma } from "@/lib/prisma";
import { searchOrderIds } from "@/lib/search-query";
import { getSiteSettings } from "@/lib/settings";
import { CARRIERS, carrierLabel } from "@/lib/shipping";
import { getConfiguredSiteOrigin } from "@/lib/site-url";

import {
  answerTelegramCallback,
  editTelegramKeyboard,
  sendTelegramDocument,
  sendTelegramMessage,
  telegramChatId,
  type InlineKeyboard,
} from "./telegram";
import {
  BOT_COMMANDS,
  decodeButton,
  encodeButton,
  orderNumberQuery,
  parseCarrier,
  parseCommand,
  parseStatus,
} from "./telegram-commands";
import { buildNewOrderTelegramMessage } from "./telegram-message";

const userSchema = z.object({
  id: z.number(),
  username: z.string().optional(),
  first_name: z.string().optional(),
});
const messageSchema = z.object({
  message_id: z.number(),
  chat: z.object({ id: z.number() }),
  text: z.string().optional(),
});
export const telegramUpdateSchema = z.object({
  update_id: z.number(),
  message: messageSchema.extend({ from: userSchema.optional() }).optional(),
  callback_query: z
    .object({
      id: z.string(),
      from: userSchema,
      data: z.string().optional(),
      message: messageSchema.optional(),
    })
    .optional(),
});
export type TelegramUpdate = z.infer<typeof telegramUpdateSchema>;

type User = z.infer<typeof userSchema>;

/**
 * Yalnızca yapılandırılmış sohbet. Grupta kullanılıyorsa
 * `TELEGRAM_ALLOWED_USER_IDS` ile kişi bazında da daraltılabilir.
 */
function isAllowed(chatId: number | undefined, user: User | undefined): boolean {
  if (chatId === undefined || !user || String(chatId) !== telegramChatId()) return false;
  const allowed = (process.env.TELEGRAM_ALLOWED_USER_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  return allowed.length === 0 || allowed.includes(String(user.id));
}

const userName = (user: User) => (user.username ? `@${user.username}` : (user.first_name ?? String(user.id)));

export async function handleTelegramUpdate(update: TelegramUpdate): Promise<void> {
  const { message, callback_query: callback } = update;
  if (callback) {
    if (!isAllowed(callback.message?.chat.id, callback.from)) return;
    await handleButton(callback.id, callback.data ?? "", callback.message!.message_id, callback.from);
    return;
  }
  if (!message?.text || !isAllowed(message.chat.id, message.from)) return;
  const command = parseCommand(message.text);
  // Grupta sıradan sohbete karışmasın.
  if (!command) return;
  await handleCommand(command.name, command.args, message.from!);
}

// ---------- Komutlar ----------

async function handleCommand(name: string, args: string[], user: User): Promise<void> {
  switch (name) {
    case "bugun":
      return sendTelegramMessage(await summaryText("Bugün", 0));
    case "hafta":
      return sendTelegramMessage(await summaryText("Son 7 gün", -6));
    case "bekleyen":
      return sendTelegramMessage(await queueText());
    case "siparis":
      return withOrder(args[0], "/siparis 54", (order) => sendOrder(order.id));
    case "belge":
      return withOrder(args[0], "/belge 54", (order) => sendPdf(order.id));
    case "ara":
      return search(args.join(" "));
    case "durum":
      return withOrder(args[0], "/durum 54 üretimde", (order) => askStatus(order, args.slice(1).join(" ")));
    case "kargo":
      return withOrder(args[0], "/kargo 54 aras 123456", (order) => saveCargo(order, args.slice(1), user));
    case "start":
    case "yardim":
      return sendTelegramMessage(
        [
          "<b>Neler yapabilirim?</b>",
          "",
          ...BOT_COMMANDS.map((item) => `/${item.command} · ${escapeHtml(item.description)}`),
          "",
          "Sipariş numarasının yalnızca sonunu yazmanız yeterli. İptal, nedeni gerektiği için panelden yapılır.",
        ].join("\n"),
      );
    default:
      return sendTelegramMessage("Bu komutu tanımıyorum. Liste için /yardim yazın.");
  }
}

type FoundOrder = { id: string; orderNumber: string; status: OrderStatus };

async function withOrder(
  input: string | undefined,
  example: string,
  run: (order: FoundOrder) => Promise<void>,
): Promise<void> {
  const query = input ? orderNumberQuery(input) : null;
  if (!query) return sendTelegramMessage(`Sipariş numarasını yazın. Örnek: <code>${example}</code>`);
  const order = await prisma.order.findFirst({
    where: { orderNumber: query },
    orderBy: { createdAt: "desc" },
    select: { id: true, orderNumber: true, status: true },
  });
  if (!order) return sendTelegramMessage(`<code>${escapeHtml(input)}</code> numaralı sipariş bulunamadı.`);
  return run(order);
}

async function summaryText(title: string, fromDay: number): Promise<string> {
  const now = new Date();
  const [sales, queue] = await Promise.all([
    getSalesSummary(dayStart(now, fromDay), dayStart(now, 1)),
    getWorkQueue(now),
  ]);
  return [
    `📊 <b>${title}</b>`,
    "",
    `🛒 Yeni sipariş: <b>${sales.created}</b>`,
    `✅ Kesinleşen: <b>${sales.confirmed.count}</b> · ${formatTRY(sales.confirmed.total)}`,
    `💰 Ödenen: <b>${sales.paid.count}</b> · ${formatTRY(sales.paid.total)}`,
    "",
    `Onay bekleyen ${queue.toApprove.length} · havale bekleyen ${queue.awaitingTransfer.length} · geciken ${queue.late.length}`,
    "Ayrıntı: /bekleyen",
  ].join("\n");
}

const LIST_LIMIT = 10;

function orderLine(order: {
  orderNumber: string;
  customerFirstName: string;
  customerLastName: string;
  total: { toString(): string };
}): string {
  return `• <code>${escapeHtml(order.orderNumber)}</code> ${escapeHtml(`${order.customerFirstName} ${order.customerLastName}`)} · ${formatTRY(order.total.toString())}`;
}

async function queueText(): Promise<string> {
  const queue = await getWorkQueue();
  const groups = [
    { title: "⏰ Üretimi geciken", orders: queue.late },
    { title: "🆕 Onay bekleyen", orders: queue.toApprove },
    { title: "🏦 Havale bekleyen", orders: queue.awaitingTransfer },
    { title: "🪚 Ödendi, üretime alınacak", orders: queue.toStart },
    { title: "📦 Hazır, gönderilecek", orders: queue.ready },
  ].filter((group) => group.orders.length > 0);
  if (groups.length === 0) return "✨ Bekleyen iş yok.";
  return groups
    .map(({ title, orders }) =>
      [
        `<b>${title} (${orders.length})</b>`,
        ...orders.slice(0, LIST_LIMIT).map(orderLine),
        ...(orders.length > LIST_LIMIT ? [`… ve ${orders.length - LIST_LIMIT} sipariş daha`] : []),
      ].join("\n"),
    )
    .join("\n\n");
}

async function search(query: string): Promise<void> {
  if (query.trim().length < 2) {
    return sendTelegramMessage("Aranacak kelimeyi yazın. Örnek: <code>/ara yılmaz</code>");
  }
  const ids = await searchOrderIds(query);
  const orders = await prisma.order.findMany({
    where: { id: { in: ids } },
    orderBy: { createdAt: "desc" },
    take: LIST_LIMIT,
  });
  if (orders.length === 0) return sendTelegramMessage("Eşleşen sipariş yok.");
  await sendTelegramMessage(
    [
      `🔎 <b>${ids.length} sipariş</b>`,
      ...orders.map((order) => `${orderLine(order)} · ${ORDER_STATUS_LABELS[order.status]}`),
    ].join("\n"),
  );
}

// ---------- Sipariş kartı ve düğmeler ----------

const orderInclude = {
  items: { include: { product: { select: { productionTime: true } } } },
  payments: { orderBy: { createdAt: "desc" }, take: 1, select: { installment: true } },
} as const;

async function sendOrder(orderId: string): Promise<void> {
  const [order, settings] = await Promise.all([
    prisma.order.findUnique({ where: { id: orderId }, include: orderInclude }),
    getSiteSettings(),
  ]);
  if (!order) return;
  const open = order.status === "APPROVED" || order.status === "PAID" || order.status === "IN_PRODUCTION";
  const due = open ? estimatedReadyDate(order) : null;
  const cargo = [carrierLabel(order), order.trackingNumber].filter(Boolean).join(" · ");
  const status = [
    `📌 <b>${ORDER_STATUS_LABELS[order.status]}</b> · ${formatDate(order.createdAt)}`,
    due ? `🗓 Tahmini hazır: ${formatDate(due).slice(0, 10)}` : "",
    cargo ? `🚚 ${escapeHtml(cargo)}` : "",
  ].filter(Boolean);
  await sendTelegramMessage(
    `${buildNewOrderTelegramMessage(order, settings, "detail")}\n\n${status.join("\n")}`,
    orderKeyboard(order),
  );
}

/** Durum düğmeleri geçiş kurallarından çıkar; iptal neden istediği için panelde kalır. */
export function orderKeyboard(order: { id: string; status: OrderStatus }): InlineKeyboard {
  const next = allowedNextStatuses(order.status).filter((status) => status !== "CANCELLED");
  const origin = getConfiguredSiteOrigin();
  const rows: InlineKeyboard = next.map((status) => [
    {
      text: `➡️ ${ORDER_STATUS_LABELS[status]}`,
      callback_data: encodeButton({ kind: "ask", orderId: order.id, status }),
    },
  ]);
  rows.push([
    { text: "📄 PDF", callback_data: encodeButton({ kind: "pdf", orderId: order.id }) },
    // Telegram, düğmede yalnızca herkese açık https adres kabul eder.
    ...(origin?.startsWith("https://")
      ? [{ text: "Panelde aç", url: `${origin}/admin/orders/${order.id}` }]
      : []),
  ]);
  return rows;
}

function confirmKeyboard(orderId: string, status: OrderStatus): InlineKeyboard {
  return [
    [
      {
        text: `✅ Evet: ${ORDER_STATUS_LABELS[status]}`,
        callback_data: encodeButton({ kind: "do", orderId, status }),
      },
    ],
    [{ text: "Vazgeç", callback_data: encodeButton({ kind: "back", orderId }) }],
  ];
}

async function askStatus(order: FoundOrder, input: string): Promise<void> {
  const number = `<code>${escapeHtml(order.orderNumber)}</code>`;
  if (!input) {
    return sendTelegramMessage(
      `${number} şu an <b>${ORDER_STATUS_LABELS[order.status]}</b>. Yeni durumu seçin:`,
      orderKeyboard(order),
    );
  }
  const status = parseStatus(input);
  if (!status) return sendTelegramMessage("Durumu anlayamadım. Örnek: <code>/durum 54 üretimde</code>");
  if (status === "CANCELLED") {
    return sendTelegramMessage("İptal için neden gerekiyor, lütfen panelden iptal edin.");
  }
  if (status === order.status) return sendTelegramMessage(`${number} zaten bu durumda.`);
  if (!canTransition(order.status, status)) {
    return sendTelegramMessage(
      `${number} <b>${ORDER_STATUS_LABELS[order.status]}</b> durumundan doğrudan <b>${ORDER_STATUS_LABELS[status]}</b> olamaz. Sıradaki adımlar:`,
      orderKeyboard(order),
    );
  }
  await sendTelegramMessage(
    `${number}: ${ORDER_STATUS_LABELS[order.status]} → <b>${ORDER_STATUS_LABELS[status]}</b>. Onaylıyor musunuz?`,
    confirmKeyboard(order.id, status),
  );
}

async function saveCargo(order: FoundOrder, args: string[], user: User): Promise<void> {
  const carrier = args[0] ? parseCarrier(args[0]) : null;
  if (!carrier) {
    const names = Object.values(CARRIERS).map((item) => item.label).join(", ");
    return sendTelegramMessage(
      `Kargo firmasını yazın. Örnek: <code>/kargo 54 aras 123456</code>\nFirmalar: ${escapeHtml(names)}`,
    );
  }
  const trackingNumber = args.slice(1).join(" ").slice(0, 60) || null;
  await prisma.order.update({
    where: { id: order.id },
    data: { shippingCarrier: carrier, trackingNumber, lastEditedAt: new Date() },
  });
  const cargo = [CARRIERS[carrier].label, trackingNumber].filter(Boolean).join(" · ");
  await recordAudit({
    action: "UPDATE",
    entityType: "Order",
    entityId: order.id,
    summary: `${order.orderNumber} kargo bilgisi: ${cargo} (Telegram: ${userName(user)})`,
  });

  const saved = `🚚 <code>${escapeHtml(order.orderNumber)}</code> kargo bilgisi kaydedildi: ${escapeHtml(cargo)}`;
  if (canTransition(order.status, "SHIPPED") && order.status !== "SHIPPED") {
    return sendTelegramMessage(
      `${saved}\n\nGönderildi olarak işaretleyip müşteriye mail atayım mı?`,
      confirmKeyboard(order.id, "SHIPPED"),
    );
  }
  await sendTelegramMessage(
    order.status === "SHIPPED"
      ? `${saved}\n\nSipariş zaten gönderilmiş; müşteriye yeni bilgiyi panelden mail atabilirsiniz.`
      : `${saved}\n\nSipariş şu an "${ORDER_STATUS_LABELS[order.status]}". Hazır olunca gönderildi yapabilirsiniz.`,
  );
}

async function sendPdf(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { orderNumber: true, accessToken: true },
  });
  const document = order && (await getOrderDocument(order.orderNumber, order.accessToken));
  if (!document) return sendTelegramMessage("Belge hazırlanamadı.");
  await sendTelegramDocument(
    await renderOrderPdf(document),
    `siparis-${order.orderNumber}.pdf`,
    `${order.orderNumber} sipariş belgesi`,
  );
}

async function handleButton(callbackId: string, data: string, messageId: number, user: User): Promise<void> {
  const action = decodeButton(data);
  if (!action) return answerTelegramCallback(callbackId, "Bu düğme artık geçerli değil.");

  if (action.kind === "pdf") {
    await answerTelegramCallback(callbackId, "Belge hazırlanıyor…");
    return sendPdf(action.orderId);
  }
  if (action.kind === "ask") {
    await answerTelegramCallback(callbackId);
    return editTelegramKeyboard(messageId, confirmKeyboard(action.orderId, action.status));
  }
  if (action.kind === "do") {
    const result = await changeOrderStatus(action.orderId, action.status, { telegramUser: userName(user) });
    if (!result.ok) await answerTelegramCallback(callbackId, result.error);
    else if (!result.changed) await answerTelegramCallback(callbackId, "Zaten bu durumda.");
    else {
      after(() => notifyOrderStatusChanged(action.orderId, action.status));
      await answerTelegramCallback(callbackId, "Güncellendi.");
      await sendTelegramMessage(
        `✅ <code>${escapeHtml(result.orderNumber)}</code> artık <b>${ORDER_STATUS_LABELS[action.status]}</b> (${escapeHtml(userName(user))})`,
      );
    }
  } else {
    await answerTelegramCallback(callbackId);
  }

  // Düğmeleri siparişin güncel durumuna getir.
  const order = await prisma.order.findUnique({
    where: { id: action.orderId },
    select: { id: true, status: true },
  });
  await editTelegramKeyboard(messageId, order ? orderKeyboard(order) : []);
}
