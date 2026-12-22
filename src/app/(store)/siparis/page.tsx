import type { Metadata } from "next";

import { CheckoutForm } from "@/components/storefront/checkout-form";
import { getVerifiedCustomer } from "@/lib/customer-auth";
import { getNkolayConfig } from "@/lib/nkolay/config";
import { getOrderNoteTemplates } from "@/lib/order";
import { getStorefrontTexts } from "@/lib/storefront-text";

export const metadata: Metadata = {
  title: "Sipariş Oluştur",
};

export default async function CheckoutPage() {
  const [orderNotes, texts, nkolay, customer] = await Promise.all([
    getOrderNoteTemplates(),
    getStorefrontTexts(),
    getNkolayConfig(),
    getVerifiedCustomer(),
  ]);

  // Kartla ödeme yalnızca yapılandırılmış ve açıksa sunulur.
  const cardPaymentEnabled =
    nkolay.cardPaymentEnabled && Boolean(nkolay.baseUrl && nkolay.sx && nkolay.secretKey);

  return (
    <div className="wrap py-10 lg:py-16">
      <h1 className="font-heading text-5xl leading-none font-medium sm:text-6xl">
        {texts["checkout.title"]}
      </h1>
      <div className="mt-10">
        <CheckoutForm
          orderNotes={orderNotes}
          texts={texts}
          cardPaymentEnabled={cardPaymentEnabled}
          customer={
            customer
              ? {
                  firstName: customer.firstName,
                  lastName: customer.lastName,
                  email: customer.email,
                  phone: customer.phone ?? "",
                }
              : null
          }
        />
      </div>
    </div>
  );
}
