export type Piece = {
  label: string;
  /** Plandaki en ve boy (cm). */
  width: number;
  depth: number;
  round: boolean;
  /** Köşe takımı: dikdörtgen yerine L çizilir. */
  corner: boolean;
};

const MAX_PIECES = 8;

function cleanLabel(text: string): string {
  return text
    .replace(/\b(cm|dahildir|dahil|ve|birer|adet)\b/gi, "")
    .replace(/[.,;:+/()-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Serbest yazılmış ölçü metnini parçalara çevirir:
 * "85cm Çap 2 adet Berjer 85x220cm Üçlü Koltuk" → 3 parça.
 *
 * Üçlü ölçülerin sırası üründen ürüne değişiyor (150x40x85, 150x85x35).
 * Duvar mobilyasında en kısa kenar derinliktir; diğerlerinde ilk iki değer.
 */
export function parseDimensions(text: string | null | undefined, productName = ""): Piece[] {
  if (!text) return [];
  const cabinet = /dola[pb]/i.test(productName);
  const wallUnit = /konsol|dresuar|tv|bench|kitaplık/i.test(productName);
  const corner = /köşe/i.test(productName) || /köşe/i.test(text);
  const pattern = /(\d{2,3})\s*(?:cm)?\s*(?:[x×*]\s*(\d{2,3})(?:\s*(?:cm)?\s*[x×*]\s*(\d{2,3}))?|(?=\s*çap))/gi;
  // "50 ve 70cm çap" iki ayrı yuvarlak parçadır.
  const source = text.replace(/(\d{2,3})\s*ve\s*(\d{2,3})\s*cm\s*çap/gi, "$1cm çap $2cm çap");
  const matches = [...source.matchAll(pattern)];
  const pieces: Piece[] = [];

  matches.forEach((match, index) => {
    const start = match.index + match[0].length;
    const tail = source.slice(start, matches[index + 1]?.index ?? source.length);
    const round = match[2] === undefined;
    let a = Number(match[1]);
    let b = round ? a : Number(match[2]);
    if (match[3]) {
      const [low, middle, high] = [a, b, Number(match[3])].sort((x, y) => x - y);
      if (cabinet) [a, b] = [middle, low];
      else if (wallUnit) [a, b] = [high, low];
    } else if (cabinet) return; // iki değer en x yükseklik; zemin ölçüsü yok
    // Adet yalnızca ölçünün hemen ardındaysa bu parçaya aittir:
    // "100x200 masa 6 adet sandalye" tek masadır.
    const own = tail.match(/^\s*(?:cm)?\s*(?:çap)?\s*(\d+)\s*adet/i);
    const rest = own ? tail.slice(own[0].length) : tail.replace(/çap/i, "");
    // Yalnızca aynı satır; açıklamanın devamı ada karışmasın.
    const label = cleanLabel(rest.trim().split(/[\n.\d]/)[0]);
    if (/ayna/i.test(label)) return;
    // Yazım hatası olan ölçüler (50x500 sandalye) planı bozmasın.
    if (Math.min(a, b) < 20 || Math.max(a, b) > 400) return;
    const count = Math.min(6, Number(own?.[1] ?? 1));
    const piece: Piece = {
      label,
      width: Math.max(a, b),
      depth: Math.min(a, b),
      round,
      corner: corner && index === 0 && Math.min(a, b) >= 150,
    };
    for (let i = 0; i < count && pieces.length < MAX_PIECES; i++) pieces.push(piece);
  });

  // Adı yazılmamış yuvarlak parça, ardından gelenin adını alır.
  return pieces.map((piece, index) =>
    piece.round && !piece.label ? { ...piece, label: pieces[index + 1]?.label ?? "" } : piece,
  );
}

/**
 * Oda planının parçaları. Set içeriği çoğu üründe yalnızca açıklamada yazıyor
 * ("270x160 cm köşe 90x90 cm berjer"); her parçası adlandırılmışsa o kullanılır.
 */
export function productPieces(product: {
  name: string;
  dimensions: string | null;
  description: string | null;
}): Piece[] {
  const main = parseDimensions(product.dimensions, product.name);
  const detailed = parseDimensions(product.description, product.name).map((piece) => ({
    ...piece,
    label: piece.label.split(" ").slice(0, 2).join(" "),
    named: piece.label !== "" && piece.label.length <= 24,
  }));
  return detailed.length > main.length && detailed.every((piece) => piece.named)
    ? detailed
    : main;
}

/** Kartta gösterilen kısa ölçü: "200 × 100 cm". */
export function dimensionLabel(text: string | null | undefined): string | null {
  const first = parseDimensions(text)[0];
  if (!first) return null;
  return first.round ? `Ø ${first.width} cm` : `${first.width} × ${first.depth} cm`;
}
