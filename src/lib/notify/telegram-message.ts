import { escapeHtml, formatTRY } from "../email/render";

/** Telegram limiti 4096 karakter; güvenli pay bırakıyoruz. */
const TEXT_LIMIT = 3800;
const MAX_PRODUCT_NAME = 80;

/** "created": havale talebi; "paid": kart ödemesi alınınca; "detail": /siparis komutu. */
export type TelegramEvent = "created" | "paid" | "detail";

type MessageItem = {
  productName: string;
  productCode: string;
  quantity: number;
  totalPrice: { toString(): string };
};

export type MessageOrder = {
  id: string;
  orderNumber: string;
  customerFirstName: string;
  customerLastName: string;
  phone: string;
  email: string | null;
  city: string;
  district: string;
  address: string;
  postalCode: string | null;
  invoiceType: "INDIVIDUAL" | "CORPORATE";
  tcNumber: string | null;
  companyName: string | null;
  taxOffice: string | null;
  taxNumber: string | null;
  total: { toString(): string };
  customerNote: string | null;
  paidAt: Date | null;
  acceptedTerms: unknown;
  items: MessageItem[];
  payments: { installment: number | null }[];
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** Ödeme yöntemi: yeni siparişlerde kayıtlı; eskilerde ödeme kaydından anlaşılır. */
export function paymentMethodOf(order: Pick<MessageOrder, "acceptedTerms" | "payments">): "CARD" | "TRANSFER" {
  const method = record(order.acceptedTerms).paymentMethod;
  if (method === "CARD" || method === "TRANSFER") return method;
  return order.payments.length > 0 ? "CARD" : "TRANSFER";
}

/** T.C. kimlik no mesajda tam yazılmaz; yalnızca baş ve son hanesi görünür. */
export function maskTc(value: string): string {
  return value.length === 11 ? `${value.slice(0, 3)}******${value.slice(-2)}` : "***";
}

/** Saf fonksiyon: siparişten Telegram mesajı üretir (test edilebilir). */
export function buildNewOrderTelegramMessage(
  order: MessageOrder,
  settings: Record<string, string>,
  event: TelegramEvent = "created",
): string {
  const siteName = settings.siteName || "Pink Home";
  const customer = `${order.customerFirstName} ${order.customerLastName}`.trim();
  const method = paymentMethodOf(order);
  const paid = event === "paid" || order.paidAt !== null;
  const installment = order.payments[0]?.installment ?? null;

  const paymentLine = [
    method === "CARD" ? "💳 Kredi kartı" : "🏦 Havale/EFT",
    paid
      ? `✅ ödendi${installment && installment > 1 ? ` (${installment} taksit)` : ""}`
      : event === "detail"
        ? "ödeme kaydı yok"
        : method === "CARD"
        ? "⏳ ödeme bekleniyor"
        : "⏳ havale bekleniyor",
  ].join(" · ");

  const invoiceLine =
    order.invoiceType === "CORPORATE"
      ? `🧾 Kurumsal: ${escapeHtml(order.companyName ?? "-")} · VD ${escapeHtml(order.taxOffice ?? "-")} / VKN ${escapeHtml(order.taxNumber ?? "-")}`
      : `🧾 Bireysel${order.tcNumber ? ` · T.C. ${escapeHtml(maskTc(order.tcNumber))}` : ""}`;

  const addressLine = [
    escapeHtml(order.address),
    `${escapeHtml(order.district)} / ${escapeHtml(order.city)}${order.postalCode ? ` ${escapeHtml(order.postalCode)}` : ""}`,
  ].join(", ");

  const title = {
    paid: "✅ <b>Ödeme alındı</b>",
    created: "🛒 <b>Yeni sipariş</b>",
    detail: "🧾 <b>Sipariş</b>",
  }[event];

  const header = [
    `${title} · <code>${escapeHtml(order.orderNumber)}</code>`,
    "",
    paymentLine,
    `👤 ${escapeHtml(customer)}`,
    `📞 ${escapeHtml(order.phone)}${order.email ? ` · ✉️ ${escapeHtml(order.email)}` : ""}`,
    `📍 ${addressLine}`,
    invoiceLine,
    `💰 <b>${formatTRY(order.total.toString())}</b>`,
  ].join("\n");

  const note = order.customerNote
    ? `\n\n📝 <b>Not:</b> ${escapeHtml(order.customerNote.slice(0, 300))}`
    : "";

  const adminUrl = `${siteUrl()}/admin/orders/${order.id}`;
  const link = `\n\n<a href="${escapeHtml(adminUrl)}">${escapeHtml(siteName)} panelinde görüntüle</a>`;

  const itemsHeader = `\n\n📦 <b>Ürünler (${order.items.length})</b>`;
  const itemLines = order.items.map(
    (item) =>
      `• ${escapeHtml(item.productName.slice(0, MAX_PRODUCT_NAME))}${item.productCode ? ` <code>${escapeHtml(item.productCode)}</code>` : ""} ×${item.quantity} — ${formatTRY(item.totalPrice.toString())}`,
  );

  const fixedLength = header.length + itemsHeader.length + note.length + link.length;
  let visibleCount = itemLines.length;
  const hiddenText = () => (visibleCount < itemLines.length ? `\n• … +${itemLines.length - visibleCount} ürün daha` : "");

  while (
    visibleCount > 0 &&
    fixedLength + itemLines.slice(0, visibleCount).join("\n").length + hiddenText().length + 20 > TEXT_LIMIT
  ) {
    visibleCount -= 1;
  }

  const visible = itemLines.slice(0, visibleCount).join("\n");

  return `${header}${itemsHeader}${visible ? `\n${visible}` : ""}${hiddenText()}${note}${link}`;
}

function siteUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
    "https://www.pinkhometr.com.tr"
  );
}
