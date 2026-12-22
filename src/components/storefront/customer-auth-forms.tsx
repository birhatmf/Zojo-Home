"use client";

import { useActionState } from "react";
import Link from "next/link";

import { loginCustomerAction, registerCustomerAction, type CustomerAuthState } from "@/app/(store)/hesabim/actions";

export const authInputClass =
  "h-12 w-full border border-input bg-card px-3.5 text-base outline-none focus:border-ring focus:ring-1 focus:ring-ring";
export const authSubmitClass =
  "h-12 w-full rounded-xl bg-primary font-semibold text-primary-foreground transition-colors hover:bg-accent disabled:opacity-50";
export const PASSWORD_HINT =
  "En az 12 karakter; küçük harf, büyük harf, rakam ve simgeden en az üçünü içermelidir.";

export function RegisterForm() {
  const [state, formAction, isPending] = useActionState<CustomerAuthState | undefined, FormData>(
    registerCustomerAction,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <AuthField label="Ad *" error={state?.fieldErrors?.firstName}>
          <input name="firstName" required autoComplete="given-name" className={authInputClass} />
        </AuthField>
        <AuthField label="Soyad *" error={state?.fieldErrors?.lastName}>
          <input name="lastName" required autoComplete="family-name" className={authInputClass} />
        </AuthField>
      </div>
      <AuthField label="E-posta *" error={state?.fieldErrors?.email}>
        <input name="email" type="email" required autoComplete="email" className={authInputClass} />
      </AuthField>
      <AuthField label="Telefon (opsiyonel)" error={state?.fieldErrors?.phone}>
        <input
          name="phone"
          type="tel"
          inputMode="tel"
          placeholder="05xx xxx xx xx"
          autoComplete="tel"
          className={authInputClass}
        />
      </AuthField>
      <div className="grid gap-4 sm:grid-cols-2">
        <AuthField label="Şifre *" error={state?.fieldErrors?.password}>
          <input
            name="password"
            type="password"
            required
            minLength={12}
            autoComplete="new-password"
            className={authInputClass}
          />
        </AuthField>
        <AuthField label="Şifre (tekrar) *" error={state?.fieldErrors?.confirmPassword}>
          <input
            name="confirmPassword"
            type="password"
            required
            minLength={12}
            autoComplete="new-password"
            className={authInputClass}
          />
        </AuthField>
      </div>
      <p className="text-sm text-muted-foreground">{PASSWORD_HINT}</p>

      <label className="flex cursor-pointer items-start gap-2 text-xs">
        <input
          type="checkbox"
          name="acceptKvkk"
          required
          className="mt-0.5 size-3.5 shrink-0 accent-accent"
        />
        <span className="text-muted-foreground">
          <Link href="/kvkk" target="_blank" className="underline underline-offset-4 hover:text-foreground">
            KVKK aydınlatma metnini
          </Link>{" "}
          okudum ve kabul ediyorum.
        </span>
      </label>
      {state?.fieldErrors?.acceptKvkk && (
        <p className="text-xs text-destructive">{state.fieldErrors.acceptKvkk}</p>
      )}

      <AuthError message={state?.error} />

      <button
        type="submit"
        disabled={isPending}
        className={authSubmitClass}
      >
        {isPending ? "Hesap oluşturuluyor..." : "Üye Ol"}
      </button>

      <p className="text-center text-sm text-muted-foreground">
        Hesabınız var mı?{" "}
        <Link href="/giris" className="text-foreground underline underline-offset-4">
          Giriş yapın
        </Link>
      </p>
    </form>
  );
}

export function LoginForm({ redirectTo }: { redirectTo?: string }) {
  const [state, formAction, isPending] = useActionState<CustomerAuthState | undefined, FormData>(
    loginCustomerAction,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-4">
      {redirectTo && <input type="hidden" name="redirectTo" value={redirectTo} />}
      <AuthField label="E-posta *" error={state?.fieldErrors?.email}>
        <input name="email" type="email" required autoComplete="email" className={authInputClass} />
      </AuthField>
      <AuthField label="Şifre *" error={state?.fieldErrors?.password}>
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className={authInputClass}
        />
      </AuthField>
      <p className="-mt-2 text-right">
        <Link
          href="/sifremi-unuttum"
          className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 hover:text-accent"
        >
          Şifremi unuttum
        </Link>
      </p>

      <AuthError message={state?.error} />

      <button
        type="submit"
        disabled={isPending}
        className={authSubmitClass}
      >
        {isPending ? "Giriş yapılıyor..." : "Giriş Yap"}
      </button>

      <p className="text-center text-sm text-muted-foreground">
        Hesabınız yok mu?{" "}
        <Link href="/kayit" className="text-foreground underline underline-offset-4">
          Üye olun
        </Link>
      </p>
    </form>
  );
}

export function AuthField({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {error && <span role="alert" className="mt-1.5 block text-sm text-destructive">{error}</span>}
    </label>
  );
}

export function AuthError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
    >
      {message}
    </p>
  );
}
