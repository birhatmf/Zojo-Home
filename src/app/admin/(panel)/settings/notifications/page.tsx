import type { Metadata } from "next";

import { AutoMailForm, TelegramForm } from "@/components/admin/notification-forms";
import { isMailEnabled } from "@/lib/email/mailer";
import { isAutoMailOn } from "@/lib/notification-settings";
import { getTelegramWebhook, isTelegramEnabled } from "@/lib/notify/telegram";
import { BOT_COMMANDS } from "@/lib/notify/telegram-commands";
import { getSiteSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Bildirimler" };

export default async function NotificationSettingsPage() {
  const settings = await getSiteSettings();
  const telegram = isTelegramEnabled();
  const commandsOn = settings.telegramCommands === "true";
  // Telegram'ın son hatası (ör. adrese ulaşamadı) burada görünür.
  const webhook = telegram && commandsOn ? await getTelegramWebhook().catch(() => null) : null;

  return (
    <div className="max-w-3xl">
      <h1 className="font-heading text-3xl font-medium">Bildirimler</h1>

      <section className="mt-6 rounded-2xl border border-border bg-card p-6">
        <h2 className="font-heading text-xl font-semibold">Telegram botu</h2>
        {telegram ? (
          <>
            <p className="mt-1 text-sm text-muted-foreground">
              {commandsOn
                ? "Komutlar açık. Yalnızca tanımlı sohbetten gelen komutlar çalışır."
                : "Sipariş bildirimleri gidiyor. Komutları açarsanız siparişleri Telegram'dan da yönetebilirsiniz."}
            </p>
            {webhook?.last_error_message && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                Telegram&apos;ın bildirdiği son hata: {webhook.last_error_message}
              </p>
            )}
            <div className="mt-5">
              <TelegramForm commandsOn={commandsOn} />
            </div>
          </>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">
            Sunucuda kapalı. Açmak için TELEGRAM_ENABLED, TELEGRAM_BOT_TOKEN ve TELEGRAM_CHAT_ID
            değerlerini tanımlayın.
          </p>
        )}
        <dl className="mt-6 grid gap-x-6 gap-y-2 border-t border-border pt-5 text-sm sm:grid-cols-[7rem_1fr]">
          {BOT_COMMANDS.map((item) => (
            <div key={item.command} className="contents">
              <dt className="font-medium">/{item.command}</dt>
              <dd className="text-muted-foreground max-sm:mb-2">{item.description}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-card p-6">
        <h2 className="font-heading text-xl font-semibold">Otomatik mailler</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {isMailEnabled()
            ? "10:00 ile 19:00 arasında gider, aynı siparişe ikinci kez gönderilmez."
            : "E-posta gönderimi sunucuda kapalı; ayarlar açılınca geçerli olur."}
        </p>
        <div className="mt-2">
          <AutoMailForm
            values={{
              mailPaymentReminder: isAutoMailOn(settings, "mailPaymentReminder"),
              mailReviewRequest: isAutoMailOn(settings, "mailReviewRequest"),
            }}
          />
        </div>
      </section>
    </div>
  );
}
