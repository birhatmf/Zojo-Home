import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/admin/login-form";
import { getVerifiedAdmin } from "@/lib/auth";
import { getSiteSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Admin Girişi",
  robots: { index: false },
};

export default async function AdminLoginPage() {
  // Geçersiz/eski sürümlü jeton varsa /admin'e geri yönlendirme döngüsü
  // oluşmaması için yalnızca doğrulanmış oturum kabul edilir.
  if (await getVerifiedAdmin()) redirect("/admin");

  const settings = await getSiteSettings();

  return (
    <div className="grid min-h-svh lg:grid-cols-[5fr_7fr]">
      <div className="flex flex-col justify-between bg-primary px-6 py-10 text-primary-foreground sm:px-10 lg:py-14">
        <p className="font-heading text-2xl font-semibold">{settings.siteName || "Pink Home"}</p>
        <p className="mt-10 max-w-sm font-heading text-4xl leading-[1.05] font-medium sm:text-5xl lg:mt-0">
          Atölye bugün ne yapıyor?
        </p>
      </div>
      <div className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <h1 className="font-heading text-3xl font-medium">Yönetim paneline giriş</h1>
          <div className="mt-8">
            <LoginForm />
          </div>
        </div>
      </div>
    </div>
  );
}
