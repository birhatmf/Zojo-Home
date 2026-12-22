import Link from "next/link";

import { ProductCard } from "@/components/storefront/product-card";
import { toProductCardData } from "@/lib/product";
import { searchStoreProductIds, type StoreSort } from "@/lib/search-query";
import { getProductsByIds } from "@/services/catalog.service";

const PAGE_SIZE = 24;

const SORT_LABELS: Record<StoreSort, string> = {
  yeni: "En yeni",
  ucuz: "Fiyat (artan)",
  pahali: "Fiyat (azalan)",
  ad: "Ada göre",
};

export type ListingParams = Record<string, string | string[] | undefined>;

function text(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function amount(value: string): number | undefined {
  const number = Number(value);
  return value !== "" && Number.isFinite(number) && number >= 0 ? number : undefined;
}

const fieldClass =
  "h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-ring";

/** Arama, fiyat filtresi, sıralama ve sayfalama ile ürün ızgarası. */
export async function ProductListing({
  basePath,
  params,
  categoryId,
  emptyText,
}: {
  basePath: string;
  params: ListingParams;
  categoryId?: string;
  emptyText: string;
}) {
  const query = text(params.q).slice(0, 100);
  const min = amount(text(params.min));
  const max = amount(text(params.max));
  const sortParam = text(params.sirala);
  const sort: StoreSort = Object.hasOwn(SORT_LABELS, sortParam)
    ? (sortParam as StoreSort)
    : "yeni";
  const page = Math.min(1000, Math.max(1, Math.floor(Number(text(params.sayfa)) || 1)));

  const { ids, total } = await searchStoreProductIds({
    query,
    categoryId,
    min,
    max,
    sort,
    page,
    pageSize: PAGE_SIZE,
  });
  const products = await getProductsByIds(ids);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtered = query !== "" || min !== undefined || max !== undefined;

  function pageUrl(target: number): string {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    if (min !== undefined) search.set("min", String(min));
    if (max !== undefined) search.set("max", String(max));
    if (sort !== "yeni") search.set("sirala", sort);
    if (target > 1) search.set("sayfa", String(target));
    const qs = search.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  const linkClass =
    "rounded-md border border-border px-4 py-2 transition-colors hover:bg-muted";

  return (
    <>
      <form
        key={pageUrl(1)}
        action={basePath}
        method="get"
        role="search"
        className="mt-8 flex flex-wrap items-center gap-2"
      >
        <input
          type="search"
          name="q"
          defaultValue={query}
          maxLength={100}
          placeholder="Ürün ara…"
          aria-label="Ürün ara"
          className={`${fieldClass} w-full sm:w-64`}
        />
        <input
          type="number"
          name="min"
          min="0"
          defaultValue={min ?? ""}
          placeholder="En az ₺"
          aria-label="En az fiyat"
          className={`${fieldClass} w-28`}
        />
        <input
          type="number"
          name="max"
          min="0"
          defaultValue={max ?? ""}
          placeholder="En çok ₺"
          aria-label="En çok fiyat"
          className={`${fieldClass} w-28`}
        />
        <select name="sirala" defaultValue={sort} aria-label="Sıralama" className={fieldClass}>
          {Object.entries(SORT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="h-10 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/85"
        >
          Uygula
        </button>
        {filtered && (
          <Link href={basePath} className="text-sm text-muted-foreground underline-offset-4 hover:underline">
            Temizle
          </Link>
        )}
      </form>

      {filtered && (
        <p className="mt-4 text-sm text-muted-foreground" role="status">
          {total} ürün bulundu
        </p>
      )}

      {products.length > 0 ? (
        <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
          {products.map((product, index) => (
            <ProductCard
              key={product.id}
              product={toProductCardData(product)}
              priority={index < 4}
              headingLevel="h2"
            />
          ))}
        </div>
      ) : (
        <p className="mt-10 text-sm text-muted-foreground">
          {filtered ? "Aramanıza uyan ürün bulunamadı." : emptyText}
        </p>
      )}

      {(totalPages > 1 || page > 1) && (
        <nav className="mt-10 flex items-center justify-center gap-4 text-sm" aria-label="Sayfalar">
          {page > 1 && (
            <Link href={pageUrl(Math.min(page - 1, totalPages))} className={linkClass}>
              Önceki
            </Link>
          )}
          <span className="text-muted-foreground">
            {page} / {totalPages}
          </span>
          {page < totalPages && (
            <Link href={pageUrl(page + 1)} className={linkClass}>
              Sonraki
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
