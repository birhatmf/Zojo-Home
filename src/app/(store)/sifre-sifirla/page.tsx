import type { Metadata } from "next";
import Link from "next/link";

import { ResetPasswordForm } from "@/components/storefront/password-reset-forms";
import { findCustomerByResetToken } from "@/lib/customer-auth";

export const metadata: Metadata = {
  title: "Yeni Şifre Belirle",
  robots: { index: false },
  // Adresteki anahtar başka sitelere yönlendiren (referrer) olarak gitmesin.
  referrer: "no-referrer",
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  const customer = typeof token === "string" ? await findCustomerByResetToken(token) : null;

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6 md:py-20">
      {customer && typeof token === "string" ? (
        <>
          <h1 className="font-heading text-5xl leading-none font-medium">Yeni şifre belirleyin</h1>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            {customer.email} hesabı için. Diğer cihazlardaki oturumlarınız kapatılır.
          </p>
          <div className="mt-8">
            <ResetPasswordForm token={token} email={customer.email} />
          </div>
        </>
      ) : (
        <>
          <h1 className="font-heading text-5xl leading-none font-medium">
            Bağlantı artık geçerli değil
          </h1>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Bağlantı 1 saat geçerlidir ve bir kez kullanılabilir. Yenisini isteyebilirsiniz.
          </p>
          <Link
            href="/sifremi-unuttum"
            className="mt-8 inline-flex h-12 items-center rounded-xl bg-primary px-6 font-semibold text-primary-foreground transition-colors hover:bg-accent"
          >
            Yeni bağlantı iste
          </Link>
        </>
      )}
    </div>
  );
}
