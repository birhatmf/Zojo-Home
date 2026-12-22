"use server";

import "server-only";

import { revalidatePath } from "next/cache";

import { recordAudit } from "@/lib/audit";
import { requireRole } from "@/lib/auth";
import { AUTO_MAILS } from "@/lib/notification-settings";
import {
  disableTelegramWebhook,
  enableTelegramWebhook,
  isTelegramEnabled,
  sendTelegramMessage,
} from "@/lib/notify/telegram";
import { BOT_COMMANDS } from "@/lib/notify/telegram-commands";
import { prisma } from "@/lib/prisma";
import { getConfiguredSiteOrigin } from "@/lib/site-url";

export type NotificationState = { error?: string; saved?: string };

const PAGE = "/admin/settings/notifications";

async function saveSetting(key: string, value: string) {
  await prisma.siteSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
}

export async function saveAutoMailsAction(
  _previous: NotificationState,
  formData: FormData,
): Promise<NotificationState> {
  const admin = await requireRole("ADMIN");
  if (!admin) return { error: "Bu işlem için yetkiniz yok." };

  for (const key of Object.keys(AUTO_MAILS)) {
    await saveSetting(key, formData.get(key) === "on" ? "true" : "false");
  }
  await recordAudit({
    actor: admin,
    action: "UPDATE",
    entityType: "Setting",
    summary: "Otomatik mail ayarları güncellendi",
  });
  revalidatePath(PAGE);
  return { saved: "Kaydedildi." };
}

export async function telegramAction(
  _previous: NotificationState,
  formData: FormData,
): Promise<NotificationState> {
  const admin = await requireRole("ADMIN");
  if (!admin) return { error: "Bu işlem için yetkiniz yok." };
  if (!isTelegramEnabled()) return { error: "Telegram sunucuda yapılandırılmamış." };

  const intent = formData.get("intent");
  try {
    if (intent === "test") {
      await sendTelegramMessage("👋 Pink Home paneli bağlantısı çalışıyor.");
      return { saved: "Test mesajı gönderildi." };
    }
    if (intent === "enable") {
      const origin = getConfiguredSiteOrigin();
      if (!origin?.startsWith("https://")) {
        return { error: "Bot komutları için sitenin https adresi gerekir (NEXT_PUBLIC_SITE_URL)." };
      }
      await enableTelegramWebhook(`${origin}/api/telegram/webhook`, BOT_COMMANDS);
    } else if (intent === "disable") {
      await disableTelegramWebhook();
    } else {
      return { error: "Geçersiz istek." };
    }
  } catch (error) {
    console.error("[telegram] ayar işlemi başarısız", error);
    return { error: error instanceof Error ? error.message : "Telegram'a ulaşılamadı." };
  }

  const enabled = intent === "enable";
  await saveSetting("telegramCommands", String(enabled));
  await recordAudit({
    actor: admin,
    action: enabled ? "ENABLE" : "DISABLE",
    entityType: "Setting",
    summary: `Telegram bot komutları ${enabled ? "açıldı" : "kapatıldı"}`,
  });
  revalidatePath(PAGE);
  return { saved: enabled ? "Bot komutları açıldı. Telegram'da /yardim yazın." : "Bot komutları kapatıldı." };
}
