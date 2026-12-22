import type { OrderStatus } from "@/generated/prisma/enums";
import { ORDER_STATUS_LABELS } from "@/lib/order-status";
import { fold } from "@/lib/search";
import { CARRIERS } from "@/lib/shipping";

/** Telegram'ın "/" menüsünde görünen komutlar. */
export const BOT_COMMANDS = [
  { command: "bugun", description: "Bugünün özeti" },
  { command: "hafta", description: "Son 7 günün özeti" },
  { command: "bekleyen", description: "İlgilenmeniz gereken siparişler" },
  { command: "siparis", description: "Sipariş detayı: /siparis 54" },
  { command: "ara", description: "Ad, telefon veya ürünle ara: /ara yılmaz" },
  { command: "durum", description: "Durum değiştir: /durum 54 üretimde" },
  { command: "kargo", description: "Kargo bilgisi: /kargo 54 aras 123456" },
  { command: "belge", description: "Sipariş PDF'i: /belge 54" },
  { command: "yardim", description: "Komut listesi" },
];

/** "/durum@PinkBot 54 üretimde" → { name: "durum", args: ["54", "üretimde"] } */
export function parseCommand(text: string): { name: string; args: string[] } | null {
  const match = text.trim().match(/^\/([a-zçğıöşü]+)(?:@\w+)?(?:\s+([\s\S]*))?$/i);
  if (!match) return null;
  return { name: fold(match[1]), args: match[2]?.split(/\s+/).filter(Boolean) ?? [] };
}

/**
 * Sipariş numarası: tam ("PNK-2026-000054") ya da yalnızca sonu ("54").
 * Kısa yazımda `-000054` ile biten en yeni sipariş aranır.
 */
export function orderNumberQuery(
  input: string,
): { equals: string } | { endsWith: string } | null {
  const value = input.trim().replace(/^#/, "").toLocaleUpperCase("en");
  if (/^\d{1,6}$/.test(value)) return { endsWith: `-${value.padStart(6, "0")}` };
  return /^[A-Z0-9]+-\d{4}-\d{6}$/.test(value) ? { equals: value } : null;
}

const STATUS_WORDS: [RegExp, OrderStatus][] = [
  [/^(onay|kabul)/, "APPROVED"],
  [/^odeme/, "PAYMENT_PENDING"],
  [/^oden/, "PAID"],
  [/^uretim/, "IN_PRODUCTION"],
  [/^hazir/, "READY"],
  [/^(gonder|kargo|yolda|sevk)/, "SHIPPED"],
  [/^(tamam|teslim)/, "COMPLETED"],
  [/^iptal/, "CANCELLED"],
];

export function parseStatus(input: string): OrderStatus | null {
  const word = fold(input.trim());
  return STATUS_WORDS.find(([pattern]) => pattern.test(word))?.[1] ?? null;
}

export function parseCarrier(input: string): string | null {
  const word = fold(input.trim());
  if (word.length < 3) return null;
  return (
    Object.entries(CARRIERS).find(
      ([code, carrier]) => fold(code) === word || fold(carrier.label).split(/[ /]+/).includes(word),
    )?.[0] ?? null
  );
}

// ---------- Düğme verisi (Telegram sınırı: 64 bayt) ----------

export type ButtonAction =
  /** Onay sor → uygula. İki adım: yanlışlıkla basınca müşteriye mail gitmesin. */
  | { kind: "ask" | "do"; orderId: string; status: OrderStatus }
  | { kind: "back" | "pdf"; orderId: string };

export function encodeButton(action: ButtonAction): string {
  return "status" in action
    ? `${action.kind}:${action.orderId}:${action.status}`
    : `${action.kind}:${action.orderId}`;
}

export function decodeButton(data: string): ButtonAction | null {
  const [kind, orderId, status] = data.split(":");
  if (!/^[0-9a-f-]{36}$/.test(orderId ?? "")) return null;
  if (kind === "back" || kind === "pdf") return { kind, orderId };
  if ((kind === "ask" || kind === "do") && status && Object.hasOwn(ORDER_STATUS_LABELS, status)) {
    return { kind, orderId, status: status as OrderStatus };
  }
  return null;
}
