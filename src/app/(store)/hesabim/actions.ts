"use server";

import "server-only";

import { compare, hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";

import {
  createCustomerSession,
  createPasswordResetToken,
  destroyCustomerSession,
  findCustomerByResetToken,
  getVerifiedCustomer,
} from "@/lib/customer-auth";
import { isMailEnabled } from "@/lib/email/mailer";
import { sendPasswordResetEmail } from "@/lib/email/password-reset";
import { prisma } from "@/lib/prisma";
import {
  clearAttempts,
  getClientIp,
  isRateLimited,
  rateLimit,
  recordFailedAttempt,
} from "@/lib/rate-limit";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { getConfiguredSiteOrigin } from "@/lib/site-url";
import {
  customerLoginSchema,
  customerProfileSchema,
  customerRegisterSchema,
  passwordResetRequestSchema,
  passwordResetSchema,
} from "@/validations/customer";

export type CustomerAuthState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  success?: string;
};

// Hesap kilitleme eşiği: 10 ardışık başarısız deneme sonrası 15 dk kilitli.
const MAX_FAILED_LOGINS = 10;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

function fieldErrorsFrom(issues: { path: PropertyKey[]; message: string }[]) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

/** Formdan gelen telefon alanını (boş string | { raw, normalized }) kayıt şekline çevirir. */
function phoneFields(value: unknown): { phone: string | null; phoneNormalized: string | null } {
  if (typeof value === "object" && value !== null && "raw" in value) {
    const phone = value as { raw: string; normalized: string };
    return { phone: phone.raw, phoneNormalized: phone.normalized };
  }
  return { phone: null, phoneNormalized: null };
}

/**
 * Üyelik kaydı. E-posta doğrulaması YOKTUR: hesap doğrudan aktif oluşturulur
 * ve müşteri giriş yapmış olarak hesabına yönlendirilir.
 */
export async function registerCustomerAction(
  _previousState: CustomerAuthState | undefined,
  formData: FormData,
): Promise<CustomerAuthState> {
  const ip = getClientIp(await headers());
  const rateKey = `customer-register:${ip}`;
  if (isRateLimited(rateKey)) {
    return { error: "Çok fazla kayıt denemesi. Lütfen bir süre sonra tekrar deneyin." };
  }

  const parsed = customerRegisterSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    phone: formData.get("phone") ?? "",
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
    acceptKvkk: formData.get("acceptKvkk") === "on",
  });
  if (!parsed.success) {
    return {
      error: "Lütfen form alanlarını kontrol edin.",
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
    };
  }

  const existing = await prisma.customer.findUnique({
    where: { email: parsed.data.email },
    select: { id: true },
  });
  if (existing) {
    recordFailedAttempt(rateKey);
    // Hesap enumerasyonunu engellemek için hata metni e-postanın kayıtlı
    // olup olmadığını ele vermez; tek farklılık bu denemenin hız limitine
    // sayılmasıdır.
    return {
      error: "Kayıt tamamlanamadı. Giriş yapmayı deneyin veya bize ulaşın.",
    };
  }

  const phone = phoneFields(parsed.data.phone);

  let customer: { id: string; sessionVersion: number };
  try {
    customer = await prisma.customer.create({
      data: {
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        email: parsed.data.email,
        phone: phone.phone,
        phoneNormalized: phone.phoneNormalized,
        passwordHash: await hash(parsed.data.password, 12),
      },
      select: { id: true, sessionVersion: true },
    });
  } catch (error) {
    console.error("Customer register failed:", error);
    return { error: "Hesap oluşturulamadı. Lütfen tekrar deneyin." };
  }

  clearAttempts(rateKey);
  await createCustomerSession(customer.id, customer.sessionVersion);
  redirect("/hesabim");
}

/** E-posta + şifre ile giriş. */
export async function loginCustomerAction(
  _previousState: CustomerAuthState | undefined,
  formData: FormData,
): Promise<CustomerAuthState> {
  const ip = getClientIp(await headers());
  const rateKey = `customer-login:${ip}`;
  if (isRateLimited(rateKey)) {
    return { error: "Çok fazla deneme yapıldı. Lütfen 15 dakika sonra tekrar deneyin." };
  }

  const parsed = customerLoginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return {
      error: "Lütfen form alanlarını kontrol edin.",
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
    };
  }

  const customer = await prisma.customer.findUnique({
    where: { email: parsed.data.email },
  });

  if (!customer || !customer.active) {
    recordFailedAttempt(rateKey);
    return { error: "E-posta veya şifre hatalı." };
  }

  if (customer.lockedUntil && customer.lockedUntil > new Date()) {
    return {
      error: "Hesap geçici olarak kilitli. Lütfen birkaç dakika sonra tekrar deneyin.",
    };
  }

  const passwordOk = await compare(parsed.data.password, customer.passwordHash);
  if (!passwordOk) {
    recordFailedAttempt(rateKey);
    await incrementFailedLogin(customer.id, customer.failedLoginCount);
    return { error: "E-posta veya şifre hatalı." };
  }

  const fresh = await prisma.customer.update({
    where: { id: customer.id },
    data: { failedLoginCount: 0, lockedUntil: null },
    select: { sessionVersion: true },
  });

  clearAttempts(rateKey);
  await createCustomerSession(customer.id, fresh.sessionVersion);

  // Yalnızca aynı origin'e çözümlenen göreli yollar kabul edilir; açık
  // yönlendirme (ters bölü / "//" baypası dahil) engellenir.
  const redirectTo = safeRedirectPath(
    formData.get("redirectTo"),
    getConfiguredSiteOrigin() ?? "https://internal.invalid",
  );
  redirect(redirectTo ?? "/hesabim");
}

export async function logoutCustomerAction(): Promise<void> {
  await destroyCustomerSession();
  redirect("/");
}

async function incrementFailedLogin(
  customerId: string,
  currentCount: number,
): Promise<void> {
  const nextCount = currentCount + 1;
  await prisma.customer.update({
    where: { id: customerId },
    data: {
      failedLoginCount: nextCount,
      lockedUntil:
        nextCount >= MAX_FAILED_LOGINS
          ? new Date(Date.now() + LOCKOUT_DURATION_MS)
          : null,
    },
  });
}

/**
 * Şifre sıfırlama bağlantısı ister. Yanıt, hesabın var olup olmadığını ele
 * vermez; arama ve gönderim yanıttan sonra yapıldığı için süre de farklılaşmaz.
 */
export async function requestPasswordResetAction(
  _previousState: CustomerAuthState | undefined,
  formData: FormData,
): Promise<CustomerAuthState> {
  const parsed = passwordResetRequestSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  }

  const ip = getClientIp(await headers());
  if (!rateLimit(`password-reset:${ip}`, 5, 15 * 60_000).ok) {
    return { error: "Çok fazla istek gönderildi. Lütfen 15 dakika sonra tekrar deneyin." };
  }

  // Bağlantı istek başlığından değil yapılandırmadan üretilir; sahte Host
  // başlığıyla müşteriye saldırganın adresi gönderilemez.
  const origin = getConfiguredSiteOrigin();
  if (!isMailEnabled() || !origin) {
    console.error("Şifre sıfırlama: e-posta gönderimi veya site adresi yapılandırılmamış.");
    return {
      error: "Şu anda e-posta gönderemiyoruz. Şifrenizi yenilemek için WhatsApp'tan bize yazın.",
    };
  }

  const { email } = parsed.data;
  after(async () => {
    // Aynı kişinin posta kutusu doldurulmasın.
    if (!rateLimit(`password-reset-mail:${email}`, 3, 60 * 60_000).ok) return;
    try {
      const customer = await prisma.customer.findFirst({
        where: { email, active: true },
        select: { id: true, email: true, firstName: true, sessionVersion: true },
      });
      if (!customer) return;
      const token = await createPasswordResetToken(customer);
      await sendPasswordResetEmail({
        to: customer.email,
        firstName: customer.firstName,
        url: `${origin}/sifre-sifirla?token=${encodeURIComponent(token)}`,
      });
    } catch (error) {
      console.error("Şifre sıfırlama e-postası gönderilemedi:", error);
    }
  });

  return {
    success: `${email} adresiyle bir hesap varsa bağlantı birkaç dakika içinde ulaşır. Gelmezse gereksiz (spam) klasörüne bakın.`,
  };
}

/** Bağlantıdaki jetonla yeni şifreyi kaydeder ve müşteriyi giriş yapmış sayar. */
export async function resetPasswordAction(
  _previousState: CustomerAuthState | undefined,
  formData: FormData,
): Promise<CustomerAuthState> {
  const parsed = passwordResetSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  }

  const expired = { error: "Bağlantının süresi dolmuş veya daha önce kullanılmış. Yenisini isteyin." };
  const customer = await findCustomerByResetToken(parsed.data.token);
  if (!customer) return expired;

  const passwordHash = await hash(parsed.data.password, 12);
  // Sürüm koşulu tek kullanımı garanti eder; sürüm artışı diğer cihazlardaki
  // oturumları da kapatır.
  const updated = await prisma.customer.updateMany({
    where: { id: customer.id, active: true, sessionVersion: customer.sessionVersion },
    data: {
      passwordHash,
      sessionVersion: { increment: 1 },
      failedLoginCount: 0,
      lockedUntil: null,
    },
  });
  if (updated.count === 0) return expired;

  await createCustomerSession(customer.id, customer.sessionVersion + 1);
  redirect("/hesabim");
}

/** Hesap bilgilerini günceller (ad, soyad, telefon). */
export async function updateCustomerProfileAction(
  _previousState: CustomerAuthState | undefined,
  formData: FormData,
): Promise<CustomerAuthState> {
  const customer = await getVerifiedCustomer();
  if (!customer) return { error: "Oturum bulunamadı. Lütfen tekrar giriş yapın." };

  const parsed = customerProfileSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    phone: formData.get("phone") ?? "",
  });
  if (!parsed.success) {
    return {
      error: "Lütfen form alanlarını kontrol edin.",
      fieldErrors: fieldErrorsFrom(parsed.error.issues),
    };
  }

  const updatedPhone = phoneFields(parsed.data.phone);

  await prisma.customer.update({
    where: { id: customer.id },
    data: {
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      phone: updatedPhone.phone,
      phoneNormalized: updatedPhone.phoneNormalized,
    },
  });

  revalidatePath("/hesabim");
  return {};
}
