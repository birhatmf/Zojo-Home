"use client";

import Link from "next/link";

/** Mağaza sayfalarında beklenmeyen hata; üst menü ve alt bilgi görünür kalır. */
export default function StoreError({ retry }: { error: Error; retry: () => void }) {
  return (
    <div className="wrap max-w-xl py-24">
      <h1 className="font-heading text-5xl leading-none font-medium">Bu sayfa açılamadı</h1>
      <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
        Sorun bizden kaynaklandı, sepetiniz duruyor. Tekrar deneyin; sürerse bize yazın.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="h-12 rounded-xl bg-primary px-6 font-semibold text-primary-foreground transition-colors hover:bg-accent"
        >
          Tekrar dene
        </button>
        <Link
          href="/iletisim"
          className="inline-flex h-12 items-center rounded-xl border border-foreground px-6 font-semibold"
        >
          İletişim
        </Link>
      </div>
    </div>
  );
}
