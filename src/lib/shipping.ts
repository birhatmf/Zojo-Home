/** Taşıyıcılar; `track` varsa müşteriye takip bağlantısı gösterilir. */
export const CARRIERS: Record<string, { label: string; track?: (code: string) => string }> = {
  YURTICI: {
    label: "Yurtiçi Kargo",
    track: (code) => `https://www.yurticikargo.com/tr/online-servisler/gonderi-sorgula?code=${code}`,
  },
  ARAS: {
    label: "Aras Kargo",
    track: (code) => `https://kargotakip.araskargo.com.tr/mainpage.aspx?code=${code}`,
  },
  PTT: {
    label: "PTT Kargo",
    track: (code) => `https://gonderitakip.ptt.gov.tr/Track/Verify?q=${code}`,
  },
  SURAT: {
    label: "Sürat Kargo",
    track: (code) => `https://suratkargo.com.tr/KargoTakip/?kargotakipno=${code}`,
  },
  NAKLIYE: { label: "Nakliye / ambar" },
  KENDI: { label: "Kendi aracımız" },
};

export type Shipping = { shippingCarrier: string | null; trackingNumber: string | null };

export function carrierLabel(order: Shipping): string | null {
  return order.shippingCarrier ? (CARRIERS[order.shippingCarrier]?.label ?? null) : null;
}

export function trackingUrl(order: Shipping): string | null {
  if (!order.shippingCarrier || !order.trackingNumber) return null;
  return CARRIERS[order.shippingCarrier]?.track?.(encodeURIComponent(order.trackingNumber)) ?? null;
}
