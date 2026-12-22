import type { BankAccount, Order, OrderItem } from "@/generated/prisma/client";
import { estimatedReadyDate } from "@/lib/business-days";
import { whatsappUrl } from "@/lib/format";
import { displayName } from "@/lib/product";
import type { SiteSettings } from "@/lib/settings";
import { carrierLabel, trackingUrl } from "@/lib/shipping";

import {
  escapeHtml,
  formatTRY,
  renderButton,
  renderInfoBox,
  renderLayout,
  renderParagraph,
} from "./render";

export type OrderEmailType =
  | "ORDER_RECEIVED"
  | "PAYMENT_PENDING"
  | "PAID"
  | "SHIPPED"
  | "COMPLETED"
  | "CANCELLED"
  | "PAYMENT_REMINDER"
  | "REVIEW_REQUEST";

type OrderWithItems = Order & {
  items: (OrderItem & {
    product: { productionTime: string | null; images: { url: string }[] } | null;
  })[];
};

type BuildInput = {
  type: OrderEmailType;
  order: OrderWithItems;
  settings: SiteSettings;
  bankAccounts: BankAccount[];
  /** Adminin "tekrar mail gönder" sırasında eklediği, müşteriye görünen not. */
  customNote?: string | null;
  /** PDF sipariş belgesi bu e-postaya eklendiyse true. */
  attached?: boolean;
};

export type OrderEmailContent = {
  subject: string;
  html: string;
  text: string;
};

/** Banka hesaplarının yazıldığı mailler. */
export const WITH_BANK: OrderEmailType[] = ["PAYMENT_PENDING", "PAYMENT_REMINDER"];

const SUBJECTS: Record<OrderEmailType, (orderNumber: string) => string> = {
  ORDER_RECEIVED: (number) => `Siparişiniz alındı · ${number}`,
  PAYMENT_PENDING: (number) => `Ödeme bilgileri · ${number}`,
  PAID: (number) => `Ödemeniz alındı · ${number}`,
  SHIPPED: (number) => `Siparişiniz yola çıktı · ${number}`,
  COMPLETED: (number) => `Teslimat tamamlandı · ${number}`,
  CANCELLED: (number) => `Siparişiniz iptal edildi · ${number}`,
  PAYMENT_REMINDER: (number) => `Ödemenizi bekliyoruz · ${number}`,
  REVIEW_REQUEST: (number) => `Yeni mobilyanız nasıl? · ${number}`,
};

const TITLES: Record<OrderEmailType, string> = {
  ORDER_RECEIVED: "Siparişiniz alındı",
  PAYMENT_PENDING: "Ödeme bilgileri",
  PAID: "Ödemeniz alındı",
  SHIPPED: "Siparişiniz yola çıktı",
  COMPLETED: "Teslimat tamamlandı",
  CANCELLED: "Siparişiniz iptal edildi",
  PAYMENT_REMINDER: "Ödemenizi bekliyoruz",
  REVIEW_REQUEST: "Yeni mobilyanız nasıl?",
};

function siteUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
    "https://www.pinkhometr.com.tr"
  );
}

/**
 * Sipariş özeti bağlantısı. Durum sayfası sipariş numarasının yanı sıra
 * tahmin edilemez `accessToken` ile yetkilendirilir.
 */
function orderSummaryPath(order: OrderWithItems): string {
  return `/siparis/basarili?order=${encodeURIComponent(order.orderNumber)}&token=${encodeURIComponent(order.accessToken)}`;
}

/** PDF sipariş belgesi; sözleşmelerin müşteride kalıcı kopyası olur. */
function orderDocumentPath(order: OrderWithItems): string {
  return `/api/orders/document?order=${encodeURIComponent(order.orderNumber)}&token=${encodeURIComponent(order.accessToken)}`;
}

function addressLine(order: OrderWithItems): string {
  const postal = order.postalCode ? ` ${order.postalCode}` : "";
  return `${order.address}, ${order.district}/${order.city}${postal}`;
}

/**
 * Fotoğraf `_next/image` üzerinden gider: görseller WebP, bazı e-posta
 * istemcileri (Outlook) WebP açamaz; bu adres onlara JPEG verir.
 */
function photoHtml(item: OrderWithItems["items"][number]): string {
  const url = item.product?.images[0]?.url;
  if (!url?.startsWith("/")) return "";
  const src = `${siteUrl()}/_next/image?url=${encodeURIComponent(url)}&w=128&q=75`;
  return `<img src="${escapeHtml(src)}" width="64" height="64" alt="" style="float:left;width:64px;height:64px;object-fit:cover;border-radius:10px;margin:0 12px 0 0;" />`;
}

/** İptal nedeni admin notunun içinde tutulur; notun kalanı müşteriye gitmez. */
function cancelReason(adminNote: string | null): string | null {
  const marker = "İptal nedeni: ";
  return adminNote?.includes(marker) ? adminNote.split(marker).at(-1)!.trim() : null;
}

function formatDay(date: Date): string {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Istanbul",
  }).format(date);
}

/** Tahmini hazır olma bilgisi; yalnızca ürünlerin üretim süresi yazılıysa. */
function readyLine(type: OrderEmailType, order: OrderWithItems): string | null {
  if (type !== "PAID") return null;
  const date = estimatedReadyDate(order);
  return date
    ? `Siparişinizin en geç ${formatDay(date)} tarihinde hazır olmasını bekliyoruz. Bu tahmini tarihtir; teslimat günü için sizi ayrıca arayacağız.`
    : null;
}

function shippingLine(type: OrderEmailType, order: OrderWithItems): string | null {
  if (type !== "SHIPPED") return null;
  const parts = [carrierLabel(order), order.trackingNumber && `Takip no: ${order.trackingNumber}`];
  return parts.filter(Boolean).join(" · ") || order.productionNote || null;
}

function summaryHtml(order: OrderWithItems): string {
  const rows = order.items
    .map(
      (item) => `<tr>
        <td style="padding:8px 0;border-bottom:1px solid #cdd7cc;font-size:13px;line-height:1.5;">
          ${photoHtml(item)}
          ${escapeHtml(displayName(item.productName))}
          <div style="color:#4d6156;font-size:11px;">${escapeHtml(item.productCode)}</div>
        </td>
        <td style="padding:8px 4px;border-bottom:1px solid #cdd7cc;font-size:13px;text-align:center;">${item.quantity}</td>
        <td style="padding:8px 0;border-bottom:1px solid #cdd7cc;font-size:13px;text-align:right;white-space:nowrap;">${formatTRY(item.unitPrice.toString())}</td>
        <td style="padding:8px 0;border-bottom:1px solid #cdd7cc;font-size:13px;text-align:right;white-space:nowrap;">${formatTRY(item.totalPrice.toString())}</td>
      </tr>`,
    )
    .join("");

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0;border-collapse:collapse;">
    <thead>
      <tr>
        <th align="left" style="padding:0 0 6px;font-size:11px;color:#4d6156;">Ürün</th>
        <th align="center" style="padding:0 4px 6px;font-size:11px;color:#4d6156;">Adet</th>
        <th align="right" style="padding:0 0 6px;font-size:11px;color:#4d6156;">Birim</th>
        <th align="right" style="padding:0 0 6px;font-size:11px;color:#4d6156;">Toplam</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
    <tr>
      <td style="padding:4px 0;font-size:13px;color:#4d6156;">Ara toplam</td>
      <td align="right" style="padding:4px 0;font-size:13px;">${formatTRY(order.subtotal.toString())}</td>
    </tr>
    <tr>
      <td style="padding:8px 0 0;font-size:15px;font-weight:600;">Toplam</td>
      <td align="right" style="padding:8px 0 0;font-size:15px;font-weight:600;">${formatTRY(order.total.toString())}</td>
    </tr>
  </table>`;
}

function summaryText(order: OrderWithItems): string {
  const items = order.items
    .map(
      (item) =>
        `- ${displayName(item.productName)} (${item.productCode}) x ${item.quantity} — ${formatTRY(item.totalPrice.toString())}`,
    )
    .join("\n");
  return `${items}\n\nAra toplam: ${formatTRY(order.subtotal.toString())}\nToplam: ${formatTRY(order.total.toString())}`;
}

function paymentHtml(order: OrderWithItems, banks: BankAccount[]): string {
  const accounts = banks
    .map(
      (bank) => `<div style="margin:0 0 10px;">
        <strong>${escapeHtml(bank.bankName)}</strong><br />
        Hesap sahibi: ${escapeHtml(bank.accountHolder)}<br />
        IBAN: <span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${escapeHtml(bank.iban)}</span>
        ${bank.description ? `<br />${escapeHtml(bank.description)}` : ""}
      </div>`,
    )
    .join("");

  return renderInfoBox(
    `<div style="margin:0 0 8px;font-weight:600;">Ödeme tutarı: ${formatTRY(order.total.toString())}</div>
     ${accounts}
     <div style="color:#4d6156;">Açıklama alanına <strong>${escapeHtml(order.orderNumber)}</strong> yazmanız yeterli.</div>`,
  );
}

function paymentText(order: OrderWithItems, banks: BankAccount[]): string {
  const accounts = banks
    .map(
      (bank) =>
        `${bank.bankName}\nHesap sahibi: ${bank.accountHolder}\nIBAN: ${bank.iban}${bank.description ? `\n${bank.description}` : ""}`,
    )
    .join("\n\n");
  return `Ödeme tutarı: ${formatTRY(order.total.toString())}\n\n${accounts}\n\nAçıklama alanına ${order.orderNumber} yazmanız yeterli.`;
}

function intro(type: OrderEmailType): string {
  switch (type) {
    case "ORDER_RECEIVED":
      return "Siparişiniz bize ulaştı. Ekibimiz siparişinizi inceleyip ödeme ve teslimat süreciyle ilgili sizinle iletişime geçecek.";
    case "PAYMENT_PENDING":
      return "Siparişiniz onaylandı. Aşağıdaki hesaba ödeme yapabilirsiniz.";
    case "PAID":
      return "Ödemeniz alındı. Siparişiniz üretim planına alındı.";
    case "SHIPPED":
      return "Siparişiniz yola çıktı.";
    case "COMPLETED":
      return "Siparişiniz teslim edildi. Bizi tercih ettiğiniz için teşekkür ederiz.";
    case "CANCELLED":
      return "Siparişiniz iptal edildi.";
    case "PAYMENT_REMINDER":
      return "Siparişinizi üretime almak için havalenizi bekliyoruz. Ödemenizi yaptıysanız bu mesajı dikkate almayın; hesabımıza geçince size haber vereceğiz.";
    case "REVIEW_REQUEST":
      return "Mobilyanız elinize ulaşalı birkaç gün oldu. Memnun musunuz, düzeltmemizi istediğiniz bir şey var mı? Bu maili yanıtlayarak veya WhatsApp'tan yazarak anlatabilirsiniz. Evinizdeki halinin bir fotoğrafını gönderirseniz çok seviniriz.";
  }
}

export function buildOrderEmail({
  type,
  order,
  settings,
  bankAccounts,
  customNote,
  attached = false,
}: BuildInput): OrderEmailContent {
  const siteName = settings.siteName || "Pink Home";
  const title = TITLES[type];
  const customer = order.customerFirstName || "Değerli müşterimiz";

  const bodyParts: string[] = [
    renderParagraph(`Merhaba ${escapeHtml(customer)},`),
    renderParagraph(escapeHtml(intro(type))),
    renderInfoBox(
      `<div><strong>Sipariş numarası:</strong> ${escapeHtml(order.orderNumber)}</div>
       <div style="margin-top:4px;"><strong>Teslimat adresi:</strong> ${escapeHtml(addressLine(order))}</div>`,
    ),
  ];

  if (customNote) {
    bodyParts.push(
      renderInfoBox(
        `<div style="color:#4d6156;font-size:12px;margin-bottom:4px;">Siparişinizle ilgili not</div>${escapeHtml(customNote)}`,
      ),
    );
  }

  const ready = readyLine(type, order);
  if (ready) bodyParts.push(renderInfoBox(escapeHtml(ready)));

  const shipping = shippingLine(type, order);
  if (shipping) {
    const track = trackingUrl(order);
    bodyParts.push(renderInfoBox(`<strong>Kargo/teslimat:</strong> ${escapeHtml(shipping)}`));
    if (track) bodyParts.push(renderButton(track, "Kargomu takip et"));
  }

  if (WITH_BANK.includes(type)) {
    if (bankAccounts.length > 0) bodyParts.push(paymentHtml(order, bankAccounts));
    bodyParts.push(
      renderParagraph(
        `<span style="color:#4d6156;font-size:13px;">Kargo/teslimat bedeli ayrıca bildirilecektir.</span>`,
      ),
    );
  }

  if (type === "ORDER_RECEIVED" && order.customerNote) {
    bodyParts.push(
      renderInfoBox(
        `<div style="color:#4d6156;font-size:12px;margin-bottom:4px;">Sipariş notunuz</div>${escapeHtml(order.customerNote)}`,
      ),
    );
  }

  const reason = type === "CANCELLED" ? cancelReason(order.adminNote) : null;
  if (reason) {
    bodyParts.push(renderInfoBox(`<strong>İptal nedeni:</strong> ${escapeHtml(reason)}`));
  }

  if (type === "CANCELLED" && order.status === "CANCELLED") {
    bodyParts.push(
      renderParagraph(
        `Ödeme yaptıysanız iade süreci için ${escapeHtml(settings.email || "bizimle")} adresinden bize ulaşabilirsiniz.`,
      ),
    );
  }

  if (type === "COMPLETED") {
    bodyParts.push(
      renderParagraph(
        `Sorunuz olursa ${escapeHtml(settings.email || "bizimle")} adresinden veya ${escapeHtml(settings.phone || "telefonla")} bize ulaşabilirsiniz.`,
      ),
    );
  }

  bodyParts.push(summaryHtml(order));

  if (attached) {
    bodyParts.push(
      renderParagraph(
        `<span style="color:#4d6156;font-size:13px;">Sipariş belgesi (PDF) bu e-postaya ekli: sipariş özeti, sipariş koşulları ve onayladığınız sözleşmeler.</span>`,
      ),
    );
  }

  bodyParts.push(
    renderParagraph(
      `<a href="${escapeHtml(`${siteUrl()}${orderSummaryPath(order)}`)}" style="color:#14261d;text-decoration:underline;">Sipariş özetini görüntüle</a><br />
       <a href="${escapeHtml(`${siteUrl()}${orderDocumentPath(order)}`)}" style="color:#14261d;text-decoration:underline;">Sipariş belgesini ve sözleşmeleri indir (PDF)</a>`,
    ),
  );

  const waLink = settings.whatsapp
    ? whatsappUrl(
        settings.whatsapp,
        `Merhaba, ${order.orderNumber} numaralı siparişim hakkında yazıyorum.`,
      )
    : null;
  if (waLink) bodyParts.push(renderButton(waLink, "WhatsApp'tan yazın"));

  const html = renderLayout({
    siteName,
    title,
    bodyHtml: bodyParts.join("\n"),
    footer: {
      address: settings.address,
      phone: settings.phone,
      email: settings.email,
    },
  });

  const textParts = [
    `Merhaba ${customer},`,
    "",
    intro(type),
    "",
    `Sipariş numarası: ${order.orderNumber}`,
    `Teslimat adresi: ${addressLine(order)}`,
  ];

  if (ready) textParts.push("", ready);
  if (shipping) {
    textParts.push("", `Kargo/teslimat: ${shipping}`);
    const track = trackingUrl(order);
    if (track) textParts.push(`Takip: ${track}`);
  }
  if (WITH_BANK.includes(type) && bankAccounts.length > 0) {
    textParts.push("", paymentText(order, bankAccounts));
  }
  if (customNote) {
    textParts.push("", `Siparişinizle ilgili not: ${customNote}`);
  }
  if (type === "PAYMENT_PENDING") {
    textParts.push("", "Kargo/teslimat bedeli ayrıca bildirilecektir.");
  }
  if (type === "ORDER_RECEIVED" && order.customerNote) {
    textParts.push("", `Sipariş notunuz: ${order.customerNote}`);
  }
  if (reason) textParts.push("", `İptal nedeni: ${reason}`);
  if (waLink) textParts.push("", `WhatsApp: ${waLink}`);

  if (attached) {
    textParts.push("", "Sipariş belgesi (PDF) ekte: sipariş özeti, koşullar ve sözleşmeler.");
  }

  textParts.push(
    "",
    summaryText(order),
    "",
    `Sipariş özeti: ${siteUrl()}${orderSummaryPath(order)}`,
    `Sipariş belgesi ve sözleşmeler (PDF): ${siteUrl()}${orderDocumentPath(order)}`,
    "",
    `${siteName}${settings.address ? ` · ${settings.address}` : ""}${settings.phone ? ` · Tel: ${settings.phone}` : ""}${settings.email ? ` · ${settings.email}` : ""}`,
    "Bu e-posta siparişinizle ilgili işlemsel bir bilgilendirmedir.",
  );

  return {
    subject: SUBJECTS[type](order.orderNumber),
    html,
    text: textParts.join("\n"),
  };
}
