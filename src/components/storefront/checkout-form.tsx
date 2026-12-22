"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CreditCard, Landmark } from "lucide-react";
import { clearCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import type { ContractData } from "@/lib/legal-fill";
import { displayName } from "@/lib/product";
import { PROVINCES } from "@/lib/provinces";
import type { StorefrontTextKey } from "@/lib/storefront-text";
import { effectivePrice, useCartProducts } from "@/lib/use-cart-products";
import { LegalModal } from "@/components/storefront/legal-modal";

type PaymentMethod = "CARD" | "TRANSFER";

type FormState = {
  customerFirstName: string;
  customerLastName: string;
  phone: string;
  email: string;
  city: string;
  district: string;
  postalCode: string;
  address: string;
  invoiceType: "INDIVIDUAL" | "CORPORATE";
  tcNumber: string;
  companyName: string;
  taxOffice: string;
  taxNumber: string;
  invoiceAddress: string;
  note: string;
  paymentMethod: PaymentMethod;
  acceptPreliminaryInfo: boolean;
  acceptDistanceSales: boolean;
  acceptKvkk: boolean;
  acceptPrivacy: boolean;
  acceptMarketing: boolean;
};

const initialState: FormState = {
  customerFirstName: "",
  customerLastName: "",
  phone: "",
  email: "",
  city: "",
  district: "",
  postalCode: "",
  address: "",
  invoiceType: "INDIVIDUAL",
  tcNumber: "",
  companyName: "",
  taxOffice: "",
  taxNumber: "",
  invoiceAddress: "",
  note: "",
  paymentMethod: "CARD",
  acceptPreliminaryInfo: false,
  acceptDistanceSales: false,
  acceptKvkk: false,
  acceptPrivacy: false,
  acceptMarketing: false,
};

type LegalLink = {
  name: "acceptPreliminaryInfo" | "acceptDistanceSales" | "acceptKvkk" | "acceptPrivacy";
  label: string;
  href: string;
  slug: string;
};

const legalLinks: LegalLink[] = [
  {
    name: "acceptPreliminaryInfo",
    label: "Ön bilgilendirme formu",
    href: "/on-bilgilendirme",
    slug: "on-bilgilendirme",
  },
  {
    name: "acceptDistanceSales",
    label: "Mesafeli satış sözleşmesi",
    href: "/mesafeli-satis-sozlesmesi",
    slug: "mesafeli-satis-sozlesmesi",
  },
  { name: "acceptKvkk", label: "KVKK aydınlatma metni", href: "/kvkk", slug: "kvkk" },
  {
    name: "acceptPrivacy",
    label: "Gizlilik politikası",
    href: "/gizlilik-politikasi",
    slug: "gizlilik-politikasi",
  },
];

type PaymentFormResponse = {
  orderNumber: string;
  accessToken?: string;
  paymentUrl: string;
  fields: Record<string, string>;
};

/** Banka ödeme sayfasına gizli form ile POST eder. */
function submitPaymentForm({ paymentUrl, fields }: PaymentFormResponse) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = paymentUrl;
  form.style.display = "none";

  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }

  document.body.appendChild(form);
  form.submit();
}

export function CheckoutForm({
  orderNotes = [],
  texts,
  cardPaymentEnabled = true,
  customer = null,
}: {
  orderNotes?: string[];
  texts?: Record<StorefrontTextKey, string>;
  cardPaymentEnabled?: boolean;
  // Giriş yapmış üyenin bilgileri; misafir checkout'ta null.
  customer?: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
  } | null;
}) {
  const { cart, products, isLoading } = useCartProducts();
  const [form, setForm] = useState<FormState>(() => ({
    ...initialState,
    // Üye girişi varsa iletişim alanları hazır dolar; müşteri değiştirebilir.
    customerFirstName: customer?.firstName ?? "",
    customerLastName: customer?.lastName ?? "",
    email: customer?.email ?? "",
    phone: customer?.phone ?? "",
    // Kart ödemesi kapalıysa varsayılan havale/EFT olur.
    paymentMethod: cardPaymentEnabled ? "CARD" : "TRANSFER",
  }));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [isPending, setIsPending] = useState(false);
  const router = useRouter();

  const productMap = new Map(products.map((product) => [product.id, product]));
  const activeItems = isLoading ? [] : cart.filter((item) => productMap.has(item.productId));
  const total = activeItems.reduce((sum, item) => {
    const product = productMap.get(item.productId);
    return product ? sum + effectivePrice(product) * item.quantity : sum;
  }, 0);

  if (!isLoading && cart.length > 0 && activeItems.length === 0) {
    return (
      <div className="py-16 text-center">
        <h1 className="font-heading text-2xl font-medium">
          Sepetinizdeki ürünler artık mevcut değil
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Lütfen sepetinizi güncelleyip tekrar deneyin.
        </p>
        <Link
          href="/sepet"
          className="mt-6 inline-flex rounded-xl h-11 items-center bg-primary px-8 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/85"
        >
          Sepete Dön
        </Link>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="py-16 text-center">
        <h1 className="font-heading text-2xl font-medium">Sepetiniz boş</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Sipariş oluşturmak için önce sepetinize ürün ekleyin.
        </p>
        <Link
          href="/urunler"
          className="mt-6 inline-flex rounded-xl h-11 items-center bg-primary px-8 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/85"
        >
          Ürünleri Keşfet
        </Link>
      </div>
    );
  }

  function update<K extends keyof FormState>(name: K, value: FormState[K]) {
    setForm((previous) => ({ ...previous, [name]: value }));
    setFieldErrors((previous) => {
      if (!previous[name]) return previous;
      const next = { ...previous };
      delete next[name];
      return next;
    });
  }

  // Sözleşme modal'inde gösterilen canlı sipariş özeti.
  const summary = (
    <>
      <p className="font-medium text-foreground">
        {form.customerFirstName || "—"} {form.customerLastName}
      </p>
      <p className="mt-1 text-muted-foreground">
        {form.address || "—"}, {form.district} {form.city}
      </p>
      <p className="text-muted-foreground">
        {form.phone || "—"}
        {form.email ? ` · ${form.email}` : ""}
      </p>
      <ul className="mt-3 space-y-1">
        {activeItems.map((item) => {
          const product = productMap.get(item.productId);
          if (!product) return null;
          return (
            <li key={item.productId} className="flex justify-between gap-3">
              <span>
                {product.name} <span className="text-muted-foreground">× {item.quantity}</span>
              </span>
              <span className="shrink-0">{formatPrice(effectivePrice(product) * item.quantity)}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 flex justify-between border-t border-border pt-2 font-medium text-foreground">
        <span>Toplam</span>
        <span>{formatPrice(total)}</span>
      </p>
    </>
  );

  // Sözleşme penceresindeki [köşeli] alanlar formdaki bilgilerle dolar.
  const contract: ContractData = {
    orderNumber: "Sipariş onayında verilir",
    date: new Date().toLocaleDateString("tr-TR"),
    buyerName: `${form.customerFirstName} ${form.customerLastName}`.trim(),
    address: [form.address, [form.district, form.city].filter(Boolean).join(" / ")]
      .filter(Boolean)
      .join(", "),
    phone: form.phone,
    email: form.email,
    items: activeItems.map((item) => {
      const product = productMap.get(item.productId)!;
      return {
        name: displayName(product.name),
        quantity: item.quantity,
        unitPrice: formatPrice(effectivePrice(product)),
        details: [product.material, product.dimensions].filter(Boolean).join(", "),
        productionTime: product.productionTime ?? "",
      };
    }),
    subtotal: formatPrice(total),
    total: formatPrice(total),
    paymentMethod: form.paymentMethod === "CARD" ? "Kredi kartı (3D Secure)" : "Havale / EFT",
    kvkkUrl: "/kvkk",
  };

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setIsPending(true);
    try {
      // Fatura adresi boşsa teslimat adresi kullanılır (form'daki vaat).
      const invoiceAddress = form.invoiceAddress.trim() || form.address.trim();
      const payload = { ...form, invoiceAddress };
      const endpoint =
        form.paymentMethod === "CARD" ? "/api/payment/nkolay/init" : "/api/orders";

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          items: activeItems.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setFieldErrors(data.fieldErrors ?? {});
        setFormError(data.error ?? "Sipariş oluşturulamadı. Lütfen tekrar deneyin.");
        // Hatalı alan ekran dışında kalabilir; müşteriyi oraya götür.
        requestAnimationFrame(() =>
          document.querySelector<HTMLElement>("[data-field-error]")?.scrollIntoView({ block: "center" }),
        );
        return;
      }

      if (form.paymentMethod === "CARD") {
        // Sepet temizlenmez: ödeme yarıda kalırsa müşteri sepetini kaybetmesin.
        submitPaymentForm(data as PaymentFormResponse);
        return;
      }

      clearCart();
      router.push(
        `/siparis/basarili?order=${encodeURIComponent(data.orderNumber)}&token=${encodeURIComponent(data.accessToken ?? "")}`,
      );
    } catch {
      setFormError("Sipariş oluşturulamadı. Lütfen tekrar deneyin.");
    } finally {
      setIsPending(false);
    }
  }

  // 16px yazı: iOS alan seçilince sayfayı yakınlaştırmasın.
  const inputClass = (name: keyof FormState) =>
    `w-full border bg-card px-3.5 py-3 text-base outline-none focus:border-ring focus:ring-1 focus:ring-ring ${
      fieldErrors[name] ? "border-destructive" : "border-input"
    }`;

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
        {customer ? (
          <>
            <span className="text-muted-foreground">
              <strong className="font-medium text-foreground">
                {customer.firstName} {customer.lastName}
              </strong>{" "}
              olarak giriş yaptınız. Sipariş bu hesaba kaydedilecek.
            </span>
            <Link
              href="/hesabim"
              className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Hesabım
            </Link>
          </>
        ) : (
          <>
            <span className="text-muted-foreground">
              <strong className="font-medium text-foreground">Üye olmadan</strong>{" "}
              devam ediyorsunuz. Siparişlerinizi tek yerden takip etmek isterseniz{" "}
              <Link href="/giris?redirect=/siparis" className="text-foreground underline underline-offset-4">
                giriş yapın
              </Link>{" "}
              veya{" "}
              <Link href="/kayit" className="text-foreground underline underline-offset-4">
                üye olun
              </Link>
              .
            </span>
          </>
        )}
      </div>

      <form onSubmit={handleSubmit} className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_27rem] lg:gap-16">
      <div className="space-y-12">
        <fieldset>
          <legend className="font-heading text-3xl font-medium">{texts?.["checkout.contactHeading"] ?? "İletişim Bilgileri"}</legend>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Ad *" error={fieldErrors.customerFirstName}>
              <input
                required
                autoComplete="given-name"
                className={inputClass("customerFirstName")}
                value={form.customerFirstName}
                onChange={(event) => update("customerFirstName", event.target.value)}
              />
            </Field>
            <Field label="Soyad *" error={fieldErrors.customerLastName}>
              <input
                required
                autoComplete="family-name"
                className={inputClass("customerLastName")}
                value={form.customerLastName}
                onChange={(event) => update("customerLastName", event.target.value)}
              />
            </Field>
            <Field label="Telefon *" error={fieldErrors.phone}>
              <input
                required
                type="tel"
                inputMode="tel"
                placeholder="05xx xxx xx xx"
                autoComplete="tel"
                className={inputClass("phone")}
                value={form.phone}
                onChange={(event) => update("phone", event.target.value)}
              />
            </Field>
            <Field label="E-posta *" error={fieldErrors.email}>
              <input
                type="email"
                autoComplete="email"
                required
                className={inputClass("email")}
                value={form.email}
                onChange={(event) => update("email", event.target.value)}
              />
            </Field>
          </div>
        </fieldset>

        <fieldset>
          <legend className="font-heading text-3xl font-medium">{texts?.["checkout.deliveryHeading"] ?? "Teslimat Adresi"}</legend>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="İl *" error={fieldErrors.city}>
              <input
                required
                autoComplete="address-level1"
                list="iller"
                className={inputClass("city")}
                value={form.city}
                onChange={(event) => update("city", event.target.value)}
              />
            </Field>
            <datalist id="iller">
              {PROVINCES.map((province) => (
                <option key={province} value={province} />
              ))}
            </datalist>
            <Field label="İlçe *" error={fieldErrors.district}>
              <input
                required
                autoComplete="address-level2"
                className={inputClass("district")}
                value={form.district}
                onChange={(event) => update("district", event.target.value)}
              />
            </Field>
          </div>
          <div className="mt-4">
            <Field label="Adres *" error={fieldErrors.address}>
              <textarea
                required
                rows={3}
                autoComplete="street-address"
                className={`resize-y ${inputClass("address")}`}
                value={form.address}
                onChange={(event) => update("address", event.target.value)}
              />
            </Field>
          </div>
          <Optional
            label="Posta kodu veya sipariş notu ekle"
            forceOpen={Boolean(fieldErrors.postalCode || fieldErrors.note)}
          >
          <div className="sm:max-w-[240px]">
            <Field label="Posta Kodu" error={fieldErrors.postalCode}>
              <input
                inputMode="numeric"
                maxLength={5}
                autoComplete="postal-code"
                placeholder="34000"
                className={inputClass("postalCode")}
                value={form.postalCode}
                onChange={(event) =>
                  update("postalCode", event.target.value.replace(/\D/g, ""))
                }
              />
            </Field>
          </div>
          <div className="mt-4">
            <Field label="Sipariş Notu" error={fieldErrors.note}>
              <textarea
                rows={2}
                className={`resize-y ${inputClass("note")}`}
                value={form.note}
                onChange={(event) => update("note", event.target.value)}
              />
            </Field>
          </div>
          </Optional>
        </fieldset>

        <fieldset>
          <legend className="font-heading text-3xl font-medium">{texts?.["checkout.invoiceHeading"] ?? "Fatura Bilgileri"}</legend>

          <div className="mt-4 inline-flex rounded-xl border border-input bg-card p-1" role="group" aria-label="Fatura türü">
            {(
              [
                { value: "INDIVIDUAL", label: "Bireysel" },
                { value: "CORPORATE", label: "Kurumsal" },
              ] as const
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={form.invoiceType === option.value}
                onClick={() => update("invoiceType", option.value)}
                className={`rounded-lg px-5 py-2.5 font-medium transition-colors ${
                  form.invoiceType === option.value
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {form.invoiceType === "CORPORATE" && (
              <>
                <Field label="Şirket Ünvanı *" error={fieldErrors.companyName}>
                  <input
                    required
                    className={inputClass("companyName")}
                    value={form.companyName}
                    onChange={(event) => update("companyName", event.target.value)}
                  />
                </Field>
                <Field label="Vergi Dairesi *" error={fieldErrors.taxOffice}>
                  <input
                    required
                    className={inputClass("taxOffice")}
                    value={form.taxOffice}
                    onChange={(event) => update("taxOffice", event.target.value)}
                  />
                </Field>
                <Field label="Vergi Numarası *" error={fieldErrors.taxNumber}>
                  <input
                    required
                    inputMode="numeric"
                    maxLength={11}
                    className={inputClass("taxNumber")}
                    value={form.taxNumber}
                    onChange={(event) =>
                      update("taxNumber", event.target.value.replace(/\D/g, ""))
                    }
                  />
                </Field>
              </>
            )}
          </div>
          {form.invoiceType === "INDIVIDUAL" && (
            <div className="mt-4 sm:max-w-[320px]">
              <Field label="T.C. Kimlik No *" error={fieldErrors.tcNumber}>
                <input
                  required
                  minLength={11}
                  inputMode="numeric"
                  maxLength={11}
                  autoComplete="off"
                  className={inputClass("tcNumber")}
                  value={form.tcNumber}
                  onChange={(event) =>
                    update("tcNumber", event.target.value.replace(/\D/g, ""))
                  }
                />
              </Field>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Faturanızı kesebilmemiz için gerekli, başka bir amaçla kullanılmaz.
              </p>
            </div>
          )}
          <Optional
            label="Fatura adresim farklı"
            forceOpen={Boolean(fieldErrors.invoiceAddress)}
          >
          <div>
            <Field
              label="Fatura Adresi"
              error={fieldErrors.invoiceAddress}
            >
              <textarea
                rows={2}
                className={`resize-y ${inputClass("invoiceAddress")}`}
                value={form.invoiceAddress}
                onChange={(event) => update("invoiceAddress", event.target.value)}
              />
            </Field>
          </div>
          </Optional>
        </fieldset>

        {orderNotes.length > 0 && (
          <fieldset>
            <legend className="font-heading text-3xl font-medium">{texts?.["checkout.notesHeading"] ?? "Sipariş Maddeleri"}</legend>
            <p className="mt-2 text-sm text-muted-foreground">
              {texts?.["checkout.notesHint"] ?? "Sipariş sürecinize dair bilmeniz gereken maddeler:"}
            </p>
            <ul className="mt-4 space-y-2.5 border-t border-foreground pt-4">
              {orderNotes.map((note) => (
                <li key={note} className="flex items-start gap-3">
                  <span aria-hidden="true" className="mt-2 size-2 shrink-0 bg-accent" />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          </fieldset>
        )}

        {formError && (
          <div role="alert" className="flex items-start gap-2.5 border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}
      </div>

      <aside>
        {/* Ödeme yöntemi + buton + yasal onaylar tek panelde: kaydırmadan
            hepsi bir arada görünür. */}
        <div className="lg:sticky lg:top-24">
          <div className="rounded-3xl bg-secondary">
            <div className="p-5 lg:p-7">
              <h2 className="font-heading text-3xl font-medium">{texts?.["checkout.summary"] ?? "Sipariş Özeti"}</h2>
              <ul className="mt-3 divide-y divide-border border-y border-border">
                {activeItems.map((item) => {
                  const product = productMap.get(item.productId)!;
                  return (
                    <li key={item.productId} className="flex items-center gap-4 py-3">
                      <span className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-muted">
                        {product.imageUrl && (
                          <Image src={product.imageUrl} alt="" fill sizes="4rem" className="object-cover" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1 font-medium">
                        {displayName(product.name)}
                        <span className="block text-sm font-normal text-muted-foreground">{item.quantity} adet</span>
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums">
                        {formatPrice(effectivePrice(product) * item.quantity)}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-sm font-medium">{texts?.["cart.total"] ?? "Toplam"}</span>
                <span className="font-heading text-3xl font-semibold tabular-nums">{formatPrice(total)}</span>
              </div>

              <p className="mt-6 mb-3 font-medium">
                {texts?.["checkout.paymentHeading"] ?? "Ödeme Yöntemi"}
              </p>
              <div className={`grid gap-2 ${cardPaymentEnabled ? "grid-cols-2" : "grid-cols-1"}`}>
                {(cardPaymentEnabled
                  ? ([
                      {
                        value: "CARD",
                        icon: <CreditCard className="size-4" />,
                        title: "Kredi Kartı",
                        description: "3D Secure",
                      },
                      {
                        value: "TRANSFER",
                        icon: <Landmark className="size-4" />,
                        title: "Havale / EFT",
                        description: "Hesap bilgileri",
                      },
                    ] as const)
                  : ([
                      {
                        value: "TRANSFER",
                        icon: <Landmark className="size-4" />,
                        title: "Havale / EFT",
                        description: "Hesap bilgileri",
                      },
                    ] as const)
                ).map((option) => {
                  const selected = form.paymentMethod === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3.5 text-sm transition-colors ${
                        selected ? "border-accent bg-card ring-1 ring-accent" : "border-input hover:bg-card"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={option.value}
                        checked={selected}
                        onChange={() => update("paymentMethod", option.value)}
                        className="mt-0.5 size-4 accent-accent"
                      />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 font-medium">
                          {option.icon}
                          {option.title}
                        </span>
                        <span className="mt-0.5 block text-muted-foreground">
                          {option.description}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>

              {/* Zorunlu onaylar düğmeden önce gelir; müşteri düğmeye basınca hata almaz. */}
              <div className="mt-6 border-t border-foreground pt-5">
                <p className="mb-3 font-medium">
                  {texts?.["checkout.legalHeading"] ?? "Yasal Onaylar"}
                </p>
                <div className="space-y-1">
                  {legalLinks.map((legal) => (
                    <label key={legal.name} className="flex cursor-pointer items-start gap-3 py-1.5 text-sm">
                      <input
                        type="checkbox"
                        required
                        checked={form[legal.name]}
                        onChange={(event) => update(legal.name, event.target.checked)}
                        className="mt-0.5 size-5 shrink-0 accent-accent"
                      />
                      <span className="text-muted-foreground">
                        <LegalModal
                        slug={legal.slug}
                        label={legal.label}
                        summary={summary}
                        contract={contract}
                      />{" "}
                        {texts?.["checkout.acceptSuffix"] ?? "okudum ve kabul ediyorum."}{" "}
                        <Link
                          href={legal.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="whitespace-nowrap text-muted-foreground underline underline-offset-4 hover:text-foreground"
                        >
                          (yeni sekmede aç)
                        </Link>
                      </span>
                    </label>
                  ))}

                  <label className="flex cursor-pointer items-start gap-3 border-t border-border pt-3 pb-1 text-sm">
                    <input
                      type="checkbox"
                      checked={form.acceptMarketing}
                      onChange={(event) => update("acceptMarketing", event.target.checked)}
                      className="mt-0.5 size-5 shrink-0 accent-accent"
                    />
                    <span className="text-muted-foreground">
                      {texts?.["checkout.acceptMarketing"] ??
                        "Kampanya, indirim ve yeni ürünler hakkında e-posta/SMS ile bilgilendirilmek istiyorum. (Opsiyonel)"}
                    </span>
                  </label>
                </div>
              </div>

              <button
                type="submit"
                disabled={isPending || isLoading || total === 0}
                className="mt-5 inline-flex rounded-xl h-14 w-full items-center justify-center bg-accent text-lg font-semibold text-accent-foreground transition-colors hover:bg-primary disabled:pointer-events-none disabled:opacity-50"
              >
                {isPending
                  ? "İşleniyor..."
                  : form.paymentMethod === "CARD"
                    ? texts?.["checkout.submitCard"] ?? "Ödemeye Geç"
                    : texts?.["checkout.submit"] ?? "Sipariş Talebi Oluştur"}
              </button>

              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {form.paymentMethod === "CARD"
                  ? texts?.["checkout.cardNote"] ??
                    "Kart bilgileriniz Nkolay'ın güvenli ödeme sayfasında girilir; sitemizde saklanmaz."
                  : texts?.["checkout.noOnlinePayment"] ??
                    "Havale/EFT seçeneğinde sipariş onayından sonra hesap bilgileri iletilir."}
              </p>
            </div>
          </div>
        </div>
      </aside>
      </form>
    </>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block" data-field-error={error ? "" : undefined}>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {error && <span role="alert" className="mt-1.5 block text-sm text-destructive">{error}</span>}
    </label>
  );
}

/** İsteğe bağlı alanlar kapalı gelir; sunucu hatası varsa açılır. */
function Optional({
  label,
  forceOpen,
  children,
}: {
  label: string;
  forceOpen: boolean;
  children: React.ReactNode;
}) {
  return (
    <details open={forceOpen || undefined} className="mt-4">
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium underline underline-offset-4 hover:text-accent">
        {label}
      </summary>
      <div className="pt-3">{children}</div>
    </details>
  );
}
