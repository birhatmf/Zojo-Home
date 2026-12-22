// Arama metni normalizasyonu. SQL tarafı (search-query.ts) aynı harf eşlemesini
// kullanır; iki taraf farklılaşırsa eşleşmeler sessizce kaybolur.
export const FOLD_FROM = "ÇĞİIıÖŞÜÂÎÛçğöşüâîû";
export const FOLD_TO = "cgiiiosuaiucgosuaiu";

/** Türkçe karakter ve büyük/küçük harf farkını kaldırır: "IŞIK" → "isik". */
export function fold(value: string): string {
  return value
    .normalize("NFC")
    .replace(/./g, (char) => FOLD_TO[FOLD_FROM.indexOf(char)] ?? char)
    .toLowerCase();
}

/** Aramayı kelimelere böler; her kelime ayrı ayrı eşleşmelidir. */
export function searchTokens(query: string): string[] {
  return fold(query.slice(0, 100)).split(/\s+/).filter(Boolean).slice(0, 8);
}

/** `%token%` kalıbı; kullanıcının yazdığı % ve _ joker sayılmaz. */
export function likePattern(token: string): string {
  return `%${token.replace(/[\\%_]/g, "\\$&")}%`;
}

/**
 * Sorgu telefon numarasına benziyorsa ülke kodu/baştaki 0 atılmış rakamlar;
 * böylece "0532 111 22 33", "+90532…" ve "532…" aynı kaydı bulur.
 */
export function phoneDigits(query: string): string | null {
  const value = query.trim();
  if (!/^\+?[\d\s()-]+$/.test(value)) return null;
  let digits = value.replace(/\D/g, "");
  if (value.startsWith("+90") || (digits.length === 12 && digits.startsWith("90"))) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  return digits.length >= 3 ? digits : null;
}
