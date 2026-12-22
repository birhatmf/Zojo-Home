"use client";

import { useActionState } from "react";

import { loginAction } from "@/app/admin/login/actions";

export function LoginForm({ showTotp = false }: { showTotp?: boolean }) {
  const [state, formAction, isPending] = useActionState<
    { error?: string } | undefined,
    FormData
  >(loginAction, undefined);

  return (
    <form action={formAction} className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">
          Kullanıcı Adı veya E-posta
        </span>
        <input
          name="identifier"
          type="text"
          required
          autoComplete="username"
          className="h-12 w-full border border-input bg-card px-3.5 text-base outline-none focus:border-ring focus:ring-1 focus:ring-ring"
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">Şifre</span>
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="h-12 w-full border border-input bg-card px-3.5 text-base outline-none focus:border-ring focus:ring-1 focus:ring-ring"
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">
          2FA kodu {showTotp ? "" : "(hesabınız için etkinse doldurun)"}
        </span>
        <input
          name="totp"
          inputMode="numeric"
          maxLength={6}
          pattern="\d{6}"
          autoComplete="one-time-code"
          className="h-12 w-full border border-input bg-card px-3.5 text-base outline-none focus:border-ring focus:ring-1 focus:ring-ring"
        />
      </label>
      {state?.error && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="h-12 w-full rounded-xl bg-accent font-semibold text-accent-foreground transition-colors hover:bg-primary disabled:opacity-50"
      >
        {isPending ? "Giriş yapılıyor..." : "Giriş Yap"}
      </button>
    </form>
  );
}
