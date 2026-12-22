import { Download } from "lucide-react";

/** Sipariş özeti + koşullar + kabul edilen sözleşmeler tek PDF'te. */
export function OrderDocumentButton({ href }: { href: string }) {
  return (
    <a
      href={href}
      className="inline-flex min-h-13 items-center justify-center gap-2.5 rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground transition-colors hover:bg-accent"
    >
      <Download aria-hidden="true" className="size-5" />
      Sipariş belgesini indir (PDF)
    </a>
  );
}
