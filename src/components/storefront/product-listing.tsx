import Link from "next/link";
import { Search, SlidersHorizontal } from "lucide-react";

import { ProductCard } from "@/components/storefront/product-card";
import { SortSelect } from "@/components/storefront/sort-select";
import { toProductCardData } from "@/lib/product";
import { searchStoreProductIds, type StoreSort } from "@/lib/search-query";
import { getActiveCategories, getProductsByIds } from "@/services/catalog.service";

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

// Alanlar tek bir yumuşak çubuğun içinde; aralarında yalnızca ince ayraç var.
const fieldClass =
  "h-12 w-full bg-transparent px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset lg:text-[0.9375rem]";

/** Başlık, kategori şeridi, arama/filtre, sıralama ve sayfalama ile ürün ızgarası. */
export async function ProductListing({
  title,
  description,
  basePath,
  params,
  categoryId,
  emptyText,
}: {
  title: string;
  description?: string | null;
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

  const [{ ids, total }, categories] = await Promise.all([
    searchStoreProductIds({ query, categoryId, min, max, sort, page, pageSize: PAGE_SIZE }),
    getActiveCategories(),
  ]);
  const products = await getProductsByIds(ids);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const priceFiltered = min !== undefined || max !== undefined;
  const filtered = query !== "" || priceFiltered;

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

  const pageLink =
    "inline-flex h-12 items-center border border-foreground px-6 font-medium transition-colors hover:bg-primary hover:text-primary-foreground";
  const chips = [
    { id: undefined, name: "Tümü", href: "/urunler" },
    ...categories.map((c) => ({ id: c.id, name: c.name, href: `/kategori/${c.slug}` })),
  ];

  return (
    <div className="wrap pt-8 pb-20 lg:pt-14 lg:pb-28">
      <header>
        <h1 className="font-heading text-5xl leading-none font-medium sm:text-7xl">{title}</h1>
        {description && (
          <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground">{description}</p>
        )}
      </header>

      <nav
        aria-label="Kategoriler"
        className="no-scrollbar -mx-4 mt-6 flex gap-6 overflow-x-auto border-b border-border px-4 sm:mx-0 sm:px-0 lg:mt-10"
      >
        {chips.map((chip) => {
          const active = chip.id === categoryId;
          return (
            <Link
              key={chip.href}
              href={chip.href}
              aria-current={active ? "page" : undefined}
              className={`-mb-px flex h-12 shrink-0 items-center border-b-2 font-medium transition-colors ${
                active
                  ? "border-accent"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {chip.name}
            </Link>
          );
        })}
      </nav>

      <form
        key={pageUrl(1)}
        action={basePath}
        method="get"
        role="search"
        className="mt-6 flex flex-wrap items-center gap-2 lg:flex-nowrap lg:gap-0 lg:rounded-2xl lg:border lg:border-border lg:bg-card lg:p-1.5"
      >
        <div className="relative min-w-0 flex-1 rounded-xl border border-input bg-card lg:border-0">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            name="q"
            defaultValue={query}
            maxLength={100}
            placeholder="Ürün, ahşap veya ölçü ara"
            aria-label="Ürün ara"
            className={`${fieldClass} pl-11`}
          />
        </div>
        {/* Mobilde fiyat ve sıralama bu düğmenin arkasında kalır (JS gerekmez) */}
        <input
          id="filtre-ac"
          type="checkbox"
          defaultChecked={priceFiltered}
          aria-label="Filtreleri göster"
          className="peer sr-only lg:hidden"
        />
        <label
          htmlFor="filtre-ac"
          className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-xl border border-foreground px-4 font-medium peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring lg:hidden"
        >
          <SlidersHorizontal aria-hidden="true" className="size-4" />
          Filtrele
        </label>
        <div className="hidden w-full flex-wrap gap-2 rounded-2xl bg-secondary p-2 peer-checked:flex lg:flex lg:w-auto lg:flex-nowrap lg:items-center lg:gap-0 lg:bg-transparent lg:p-0">
          <fieldset className="flex w-full items-center rounded-xl bg-card lg:w-auto lg:rounded-none lg:border-l lg:border-border lg:bg-transparent lg:px-1">
            <legend className="sr-only">Fiyat aralığı</legend>
            <input
              type="number"
              name="min"
              min="0"
              inputMode="numeric"
              defaultValue={min ?? ""}
              placeholder="En az ₺"
              aria-label="En az fiyat"
              className={`${fieldClass} lg:w-28`}
            />
            <span aria-hidden="true" className="text-muted-foreground">
              –
            </span>
            <input
              type="number"
              name="max"
              min="0"
              inputMode="numeric"
              defaultValue={max ?? ""}
              placeholder="En çok ₺"
              aria-label="En çok fiyat"
              className={`${fieldClass} lg:w-28`}
            />
          </fieldset>
          <div className="flex-1 lg:border-l lg:border-border lg:px-1">
            <SortSelect
              name="sirala"
              value={sort}
              options={SORT_LABELS}
              className="w-full gap-3 rounded-xl border-0 bg-card px-4 text-base shadow-none data-[size=default]:h-12 lg:w-44 lg:bg-transparent lg:text-[0.9375rem]"
            />
          </div>
          <button
            type="submit"
            className="h-12 rounded-xl bg-primary px-6 font-semibold text-primary-foreground transition-colors hover:bg-accent"
          >
            Uygula
          </button>
        </div>
      </form>

      <p className="mt-5 flex items-center gap-4 text-sm text-muted-foreground" role="status">
        {total} ürün
        {filtered && (
          <Link
            href={basePath}
            className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-4 hover:text-accent"
          >
            Filtreleri temizle
          </Link>
        )}
      </p>

      {products.length > 0 ? (
        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4 lg:gap-y-14">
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
        <p className="mt-10 font-heading text-2xl">
          {filtered
            ? "Aramanıza uyan ürün bulunamadı. Daha kısa bir kelime deneyin."
            : emptyText}
        </p>
      )}

      {(totalPages > 1 || page > 1) && (
        <nav className="mt-16 flex items-center justify-center gap-6" aria-label="Sayfalar">
          {page > 1 && (
            <Link href={pageUrl(Math.min(page - 1, totalPages))} className={pageLink}>
              Önceki
            </Link>
          )}
          <span className="text-muted-foreground tabular-nums">
            {page} / {totalPages}
          </span>
          {page < totalPages && (
            <Link href={pageUrl(page + 1)} className={pageLink}>
              Sonraki
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
