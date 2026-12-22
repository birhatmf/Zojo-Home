import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, MessageCircle, Phone } from "lucide-react";

import { CartClearOnMount } from "@/components/storefront/cart-clear-on-mount";
import { CopyIbanButton } from "@/components/storefront/copy-iban-button";
import { OrderDocumentButton } from "@/components/storefront/order-document-button";
import { formatPrice, telUrl, whatsappUrl } from "@/lib/format";
import { orderDocumentPath } from "@/lib/orders/document";
import { prisma } from "@/lib/prisma";
import { displayName } from "@/lib/product";
import { getSiteSettings } from "@/lib/settings";
import { getStorefrontTexts } from "@/lib/storefront-text";

export const metadata: Metadata = {
  title: "Sipariş Talebiniz Alındı",
  robots: { index: false },
};

type SuccessPageProps = {
  searchParams: Promise<{ order?: string; token?: string; payment?: string }>;
};

export default async function OrderSuccessPage({ searchParams }: SuccessPageProps) {
  const { order: orderNumber, token, payment } = await searchParams;
  // Sipariş numarası sıralı/tahmin edilebilir olduğundan tek başına yeterli
  // değildir: her siparişin kendine ait tahmin edilemez accessToken'ı gerekir.
  if (!orderNumber || !token) notFound();

  const [order, bankAccounts, settings, texts] = await Promise.all([
    prisma.order.findFirst({
      where: { orderNumber, accessToken: token },
      select: {
        orderNumber: true,
        accessToken: true,
        items: {
          select: { id: true, productName: true, quantity: true, totalPrice: true },
        },
        total: true,
        status: true,
        paidAt: true,
        payments: {
          where: { status: "PAID" },
          orderBy: { paidAt: "desc" },
          take: 1,
          select: { authCode: true, installment: true },
        },
      },
    }),
    prisma.bankAccount.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
    }),
    getSiteSettings(),
    getStorefrontTexts(),
  ]);

  if (!order) notFound();

  // Kart ödemesi onaylandıysa sepet temizlenir (ödeme öncesi temizlenmedi).
  const isPaid = order.status === "PAID" || Boolean(order.paidAt);
  const paidPayment = order.payments[0];

  const waLink = settings.whatsapp
    ? whatsappUrl(
        settings.whatsapp,
        `Merhaba,\n\n${order.orderNumber} numaralı siparişim hakkında iletişime geçmek istiyorum.\n\nSipariş toplamı: ${formatPrice(order.total)}`,
      )
    : null;

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6 md:py-20">
      <CartClearOnMount active={isPaid || payment === "success"} />

      <div className="text-center">
        <p className="font-medium text-accent">
          {isPaid ? texts["orderSuccess.paidEyebrow"] : texts["orderSuccess.eyebrow"]}
        </p>
        <h1 className="mt-4 font-heading text-5xl leading-none font-medium sm:text-6xl">
          {isPaid ? texts["orderSuccess.paidTitle"] : texts["orderSuccess.title"]}
        </h1>
        <p className="mt-4 leading-relaxed text-muted-foreground">
          {isPaid ? texts["orderSuccess.paidMessage"] : texts["orderSuccess.message"]}
        </p>

        {isPaid && (
          <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-600/20 bg-emerald-50 px-4 py-1.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="size-4" />
            Ödeme alındı
            {paidPayment?.installment && paidPayment.installment > 1
              ? ` · ${paidPayment.installment} taksit`
              : ""}
            {paidPayment?.authCode ? ` · Onay kodu: ${paidPayment.authCode.slice(-6)}` : ""}
          </p>
        )}

      </div>

      <section className="mt-10 rounded-3xl bg-secondary p-6 sm:p-8">
        <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="text-muted-foreground">{texts["orderSuccess.orderNumber"]}</span>
          <span className="font-heading text-2xl font-semibold">{order.orderNumber}</span>
        </p>
        <ul className="mt-5 divide-y divide-border border-y border-border">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-baseline justify-between gap-4 py-3">
              <span>
                {displayName(item.productName)}{" "}
                <span className="text-muted-foreground">× {item.quantity}</span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">
                {formatPrice(item.totalPrice)}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex items-baseline justify-between">
          <span className="font-semibold">{texts["orderSuccess.total"]}</span>
          <span className="font-heading text-3xl font-semibold tabular-nums">
            {formatPrice(order.total)}
          </span>
        </p>
        <div className="mt-6 grid gap-2 text-center">
          <OrderDocumentButton href={orderDocumentPath(order)} />
          <p className="text-sm text-muted-foreground">
            Sipariş özetiniz, sipariş koşulları ve onayladığınız sözleşmeler tek dosyada.
          </p>
        </div>
      </section>

      {!isPaid && bankAccounts.length > 0 && (
        <section className="mt-12 border-t border-border pt-10">
          <h2 className="font-heading text-3xl font-medium">{texts["orderSuccess.bankHeading"]}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {texts["orderSuccess.noOnlinePayment"]}
          </p>
          <ul className="mt-6 space-y-4">
            {bankAccounts.map((account) => (
              <li key={account.id} className=" rounded-2xl border border-border p-4">
                <p className="text-sm font-medium">{account.bankName}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {account.accountHolder}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <code className="text-sm tracking-wide">{account.iban}</code>
                  <CopyIbanButton iban={account.iban} />
                </div>
                {account.description && (
                  <p className="mt-2 text-xs text-muted-foreground">{account.description}</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-12 border-t border-border pt-10">
        <h2 className="font-heading text-3xl font-medium">{texts["orderSuccess.contactHeading"]}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {texts["orderSuccess.contactHint"]}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          {waLink && (
            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex rounded-xl h-11 items-center gap-2 bg-accent px-6 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90"
            >
              <MessageCircle className="size-4" />
              {texts["orderSuccess.whatsapp"]}
            </a>
          )}
          {settings.phone && (
            <a
              href={telUrl(settings.phone)}
              className="inline-flex rounded-xl h-11 items-center gap-2 border border-border px-6 text-sm font-medium transition-colors hover:bg-muted"
            >
              <Phone className="size-4" />
              {texts["orderSuccess.call"]}
            </a>
          )}
        </div>
      </section>

      <p className="mt-12 text-center">
        <Link
          href="/urunler"
          className="text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          {texts["orderSuccess.continue"]}
        </Link>
      </p>
    </div>
  );
}
