"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";

export type CategoryIndexItem = {
  name: string;
  slug: string;
  count: number;
  imageUrl: string | null;
};

/** Kategoriler büyük bir dizin; üzerine gelinen satırın fotoğrafı yanda açılır. */
export function CategoryIndex({ heading, items }: { heading: string; items: CategoryIndexItem[] }) {
  const [active, setActive] = useState(0);

  return (
    <section className="wrap grid gap-x-16 py-16 lg:grid-cols-[5fr_7fr] lg:py-28">
      <div className="relative hidden lg:block">
        <div className="sticky top-28 aspect-[4/5] overflow-hidden rounded-3xl bg-muted">
          {items.map(
            (item, index) =>
              item.imageUrl && (
                <Image
                  key={item.slug}
                  src={item.imageUrl}
                  alt=""
                  fill
                  sizes="40vw"
                  className={`object-cover transition-opacity duration-300 ${
                    index === active ? "opacity-100" : "opacity-0"
                  }`}
                />
              ),
          )}
        </div>
      </div>

      <div>
        <h2 className="text-lg text-muted-foreground">{heading}</h2>
        <ul className="mt-4 border-t border-foreground">
          {items.map((item, index) => (
            <li key={item.slug} className="border-b border-border">
              <Link
                href={`/kategori/${item.slug}`}
                onMouseEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                className="flex items-center gap-4 py-3 transition-colors hover:text-accent lg:py-4"
              >
                <span className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-muted lg:hidden">
                  {item.imageUrl && (
                    <Image src={item.imageUrl} alt="" fill sizes="4rem" className="object-cover" />
                  )}
                </span>
                <span className="flex-1 font-heading text-2xl leading-tight font-medium sm:text-3xl lg:text-5xl">
                  {item.name}
                </span>
                <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                  {item.count} ürün
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
