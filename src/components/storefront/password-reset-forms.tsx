"use client";

import { useActionState } from "react";
import Link from "next/link";

import {
  requestPasswordResetAction,
  resetPasswordAction,
  type CustomerAuthState,
} from "@/app/(store)/hesabim/actions";
import {
  AuthError,
  AuthField,
  authInputClass,
  authSubmitClass,
  PASSWORD_HINT,
} from "@/components/storefront/customer-auth-forms";

export function ForgotPasswordForm({ email }: { email?: string }) {
  const [state, formAction, isPending] = useActionState<CustomerAuthState | undefined, FormData>(
    requestPasswordResetAction,
    undefined,
  );

  if (state?.success) {
    return (
      <div role="status" className="rounded-2xl bg-secondary p-6">
        <p className="font-heading text-2xl font-semibold">E-postanızı kontrol edin</p>
        <p className="mt-2 leading-relaxed">{state.success}</p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <AuthField label="E-posta *" error={state?.fieldErrors?.email}>
        <input
          name="email"
          type="email"
          required
          defaultValue={email}
          autoComplete="email"
          className={authInputClass}
        />
      </AuthField>
      <AuthError message={state?.error} />
      <button type="submit" disabled={isPending} className={authSubmitClass}>
        {isPending ? "Gönderiliyor..." : "Bağlantı gönder"}
      </button>
      {!email && (
        <p className="text-center text-sm text-muted-foreground">
          <Link href="/giris" className="text-foreground underline underline-offset-4">
            Girişe dön
          </Link>
        </p>
      )}
    </form>
  );
}

export function ResetPasswordForm({ token, email }: { token: string; email: string }) {
  const [state, formAction, isPending] = useActionState<CustomerAuthState | undefined, FormData>(
    resetPasswordAction,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      {/* Şifre yöneticisi yeni şifreyi doğru hesaba kaydetsin */}
      <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
      <AuthField label="Yeni şifre *" error={state?.fieldErrors?.password}>
        <input
          name="password"
          type="password"
          required
          minLength={12}
          autoComplete="new-password"
          className={authInputClass}
        />
      </AuthField>
      <p className="text-sm text-muted-foreground">{PASSWORD_HINT}</p>
      <AuthField label="Yeni şifre (tekrar) *" error={state?.fieldErrors?.confirmPassword}>
        <input
          name="confirmPassword"
          type="password"
          required
          minLength={12}
          autoComplete="new-password"
          className={authInputClass}
        />
      </AuthField>
      <AuthError message={state?.error} />
      <button type="submit" disabled={isPending} className={authSubmitClass}>
        {isPending ? "Kaydediliyor..." : "Şifreyi kaydet ve giriş yap"}
      </button>
    </form>
  );
}
