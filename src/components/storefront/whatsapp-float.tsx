"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { MessageCircle, X } from "lucide-react";

export function WhatsappFloat({
  phone,
  siteName,
}: {
  phone: string;
  siteName: string;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  // Mobilde sabit satın alma çubuğunu ve ödeme düğmesini kapatmasın.
  const hideOnMobile = pathname.startsWith("/urun/") || pathname === "/siparis" || pathname === "/sepet";
  const digits = phone.replace(/\D/g, "");
  const href = `https://wa.me/${digits}?text=${encodeURIComponent(
    "Merhaba, bilgi almak istiyorum.",
  )}`;

  return (
    <div className={`fixed right-4 bottom-4 z-50 flex-col items-end gap-3 sm:right-6 sm:bottom-6 print:hidden ${
        hideOnMobile ? "hidden lg:flex" : "flex"
      }`}>
      {open && (
        <div
          role="dialog"
          aria-label="WhatsApp iletişim"
          className="w-72 overflow-hidden rounded-3xl border border-border bg-card shadow-xl"
        >
          <div className="flex items-center gap-3 bg-primary px-4 py-3 text-primary-foreground">
            <span className="flex size-9 items-center justify-center rounded-full bg-white/10">
              <MessageCircle className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{siteName}</p>
              <p className="text-xs text-primary-foreground/80">WhatsApp</p>
            </div>
          </div>
          <div className="p-4">
            <p className="rounded-2xl bg-muted px-3 py-2 text-sm text-foreground">
              Merhaba! Size nasıl yardımcı olabiliriz? Ürünler, sipariş veya üretim
              süreci hakkında yazabilirsiniz.
            </p>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex rounded-xl h-11 items-center justify-center gap-2 bg-accent text-sm font-semibold text-accent-foreground transition-colors hover:bg-primary"
            >
              <MessageCircle className="size-4" />
              Sohbeti başlat
            </a>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? "WhatsApp penceresini kapat" : "WhatsApp ile iletişime geç"}
        aria-expanded={open}
        className="flex size-14 items-center justify-center rounded-full bg-petal text-primary shadow-lg shadow-black/20 transition-colors hover:bg-accent hover:text-accent-foreground"
      >
        {open ? <X className="size-6" /> : <MessageCircle className="size-6" />}
      </button>
    </div>
  );
}
