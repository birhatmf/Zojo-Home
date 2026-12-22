import type { Metadata } from "next";

import { ForgotPasswordForm } from "@/components/storefront/password-reset-forms";
import { getVerifiedCustomer } from "@/lib/customer-auth";

export const metadata: Metadata = {
  title: "Şifremi Unuttum",
  robots: { index: false },
};

export default async function ForgotPasswordPage() {
  const customer = await getVerifiedCustomer();

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6 md:py-20">
      <h1 className="font-heading text-5xl leading-none font-medium">Şifrenizi yenileyin</h1>
      <p className="mt-4 leading-relaxed text-muted-foreground">
        Hesabınızın e-posta adresini yazın, yeni şifre belirleme bağlantısını gönderelim.
      </p>
      <div className="mt-8">
        <ForgotPasswordForm email={customer?.email} />
      </div>
    </div>
  );
}
