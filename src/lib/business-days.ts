const DAY_MS = 86_400_000;
// Türkiye 2016'dan beri yıl boyu UTC+3; sunucunun saat diliminden bağımsız hesap.
const OFFSET_MS = 3 * 3_600_000;

/** Türkiye saatine göre gün başlangıcı; `days` ile ileri/geri kaydırılır. */
export function dayStart(date: Date, days = 0): Date {
  const local = Math.floor((date.getTime() + OFFSET_MS) / DAY_MS) + days;
  return new Date(local * DAY_MS - OFFSET_MS);
}

/** Pazartesi ile başlayan haftanın ilk günü. */
export function weekStart(date: Date): Date {
  const weekday = new Date(date.getTime() + OFFSET_MS).getUTCDay();
  return dayStart(date, -((weekday + 6) % 7));
}

export function monthStart(date: Date, months = 0): Date {
  const local = new Date(date.getTime() + OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + months, 1) - OFFSET_MS);
}

export function turkeyHour(date: Date): number {
  return new Date(date.getTime() + OFFSET_MS).getUTCHours();
}

/** "20-25 iş günüdür." → 25. İş günü yazmayan metin (ör. "Ocak 15 haftası") → null. */
export function productionDays(text: string | null | undefined): number | null {
  const match = text?.match(/(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?\s*[iİ][şs]\s*g[üu]n/i);
  return match ? Number(match[2] ?? match[1]) : null;
}

/** Hafta sonları atlanır. shortcut: resmî tatiller hesaba katılmaz; tarih "tahmini" sunulmalı. */
export function addBusinessDays(start: Date, days: number): Date {
  let date = dayStart(start);
  for (let left = days; left > 0; ) {
    date = dayStart(date, 1);
    const weekday = new Date(date.getTime() + OFFSET_MS).getUTCDay();
    if (weekday !== 0 && weekday !== 6) left--;
  }
  return date;
}

/** Siparişin en geç hazır olması beklenen gün: en uzun süreli ürüne göre. */
export function estimatedReadyDate(order: {
  createdAt: Date;
  paidAt: Date | null;
  items: { product: { productionTime: string | null } | null }[];
}): Date | null {
  const days = order.items.map((item) => productionDays(item.product?.productionTime));
  const known = days.filter((value): value is number => value !== null);
  if (known.length === 0) return null;
  return addBusinessDays(order.paidAt ?? order.createdAt, Math.max(...known));
}
