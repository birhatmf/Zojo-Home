import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  FOLD_FROM,
  FOLD_TO,
  likePattern,
  phoneDigits,
  searchTokens,
} from "@/lib/search";

// shortcut: indekssiz tam tarama; birkaç bin kayıtta yeterli. Yavaşlarsa
// katlanmış metni bir kolona yazıp pg_trgm indeksi ekleyin.
const folded = (expression: Prisma.Sql) =>
  Prisma.sql`lower(translate(${expression}, ${FOLD_FROM}, ${FOLD_TO}))`;

/** Her kelime metinde geçmeli. Kelime yoksa koşulsuz doğru. */
function matchesAll(haystack: Prisma.Sql, query: string): Prisma.Sql {
  const tokens = searchTokens(query);
  if (tokens.length === 0) return Prisma.sql`TRUE`;
  return Prisma.join(
    tokens.map((token) => Prisma.sql`${folded(haystack)} LIKE ${likePattern(token)}`),
    " AND ",
  );
}

const productText = Prisma.sql`concat_ws(' ', p."name", p."productCode",
  p."shortDescription", p."description", p."material",
  (SELECT string_agg(c."name", ' ') FROM "_CategoryToProduct" cp
     JOIN "categories" c ON c."id" = cp."A" WHERE cp."B" = p."id"))`;

/** Sipariş aramasıyla eşleşen sipariş kimlikleri. */
export async function searchOrderIds(query: string): Promise<string[]> {
  const text = Prisma.sql`concat_ws(' ', o."orderNumber", o."customerFirstName",
    o."customerLastName", o."email", o."phone", o."city", o."district", o."address",
    o."companyName", o."taxOffice", o."taxNumber", o."tcNumber", o."postalCode",
    o."adminNote", o."customerNote",
    (SELECT string_agg(concat_ws(' ', i."productName", i."productCode"), ' ')
       FROM "order_items" i WHERE i."orderId" = o."id"))`;
  const phone = phoneDigits(query);
  const phoneMatch = phone
    ? Prisma.sql`OR o."phoneNormalized" LIKE ${likePattern(phone)}`
    : Prisma.empty;
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT o."id" FROM "orders" o
    WHERE (${matchesAll(text, query)}) ${phoneMatch}`;
  return rows.map((row) => row.id);
}

/** Admin ürün araması (tüm durumlar). */
export async function searchProductIds(query: string): Promise<string[]> {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT p."id" FROM "products" p WHERE ${matchesAll(productText, query)}`;
  return rows.map((row) => row.id);
}

// Müşterinin ödeyeceği fiyat (indirim geçerliyse indirimli).
const effectivePrice = Prisma.sql`CASE WHEN p."discountPrice" > 0
  AND p."discountPrice" < p."price" THEN p."discountPrice" ELSE p."price" END`;

const STORE_ORDER = {
  yeni: Prisma.sql`p."createdAt" DESC`,
  ucuz: Prisma.sql`${effectivePrice} ASC`,
  pahali: Prisma.sql`${effectivePrice} DESC`,
  ad: Prisma.sql`${folded(Prisma.sql`p."name"`)} ASC`,
};

export type StoreSort = keyof typeof STORE_ORDER;

/** Mağaza listesi: yalnızca yayındaki ürünler, sayfalanmış kimlikler. */
export async function searchStoreProductIds(options: {
  query: string;
  categoryId?: string;
  min?: number;
  max?: number;
  sort: StoreSort;
  page: number;
  pageSize: number;
}): Promise<{ ids: string[]; total: number }> {
  const conditions = [
    Prisma.sql`p."status" = 'ACTIVE'`,
    matchesAll(productText, options.query),
  ];
  if (options.categoryId) {
    conditions.push(Prisma.sql`EXISTS (SELECT 1 FROM "_CategoryToProduct" f
      WHERE f."B" = p."id" AND f."A" = ${options.categoryId}::uuid)`);
  }
  if (options.min !== undefined) {
    conditions.push(Prisma.sql`${effectivePrice} >= ${options.min}`);
  }
  if (options.max !== undefined) {
    conditions.push(Prisma.sql`${effectivePrice} <= ${options.max}`);
  }
  const where = Prisma.join(conditions, " AND ");

  const [rows, count] = await Promise.all([
    prisma.$queryRaw<{ id: string }[]>`
      SELECT p."id" FROM "products" p WHERE ${where}
      ORDER BY ${STORE_ORDER[options.sort]}, p."id"
      LIMIT ${options.pageSize} OFFSET ${(options.page - 1) * options.pageSize}`,
    prisma.$queryRaw<{ total: number }[]>`
      SELECT count(*)::int AS total FROM "products" p WHERE ${where}`,
  ]);
  return { ids: rows.map((row) => row.id), total: count[0]?.total ?? 0 };
}
