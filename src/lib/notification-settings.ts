import type { SiteSettings } from "@/lib/settings";

/** Panelden açılıp kapatılan otomatik mailler. Kayıt yoksa açık sayılır. */
export const AUTO_MAILS = {
  mailPaymentReminder: {
    label: "Havale hatırlatması",
    description: "Ödeme bilgileri gönderildikten 2 gün sonra hâlâ ödenmediyse bir kez gider.",
  },
  mailReviewRequest: {
    label: "Memnuniyet ve yorum isteği",
    description: "Teslimat maili gittikten 5 gün sonra bir kez gider.",
  },
} as const;

export type AutoMailKey = keyof typeof AUTO_MAILS;

export function isAutoMailOn(settings: SiteSettings, key: AutoMailKey): boolean {
  return settings[key] !== "false";
}
