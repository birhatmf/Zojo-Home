import { NextResponse, after, type NextRequest } from "next/server";

import { safeEqual } from "@/lib/nkolay/hash";
import { isTelegramEnabled, telegramWebhookSecret } from "@/lib/notify/telegram";
import { handleTelegramUpdate, telegramUpdateSchema } from "@/lib/notify/telegram-bot";

/**
 * Telegram botu. İki ayrı kontrol var: istek gerçekten Telegram'dan mı (gizli
 * başlık) ve mesaj yetkili sohbetten mi (`handleTelegramUpdate`).
 */
export async function POST(request: NextRequest) {
  const secret = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!isTelegramEnabled() || !safeEqual(secret, telegramWebhookSecret())) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }

  const parsed = telegramUpdateSchema.safeParse(await request.json().catch(() => null));
  if (parsed.success) {
    // Hemen 200 dönülür; aksi halde Telegram aynı komutu tekrar gönderir.
    after(() =>
      handleTelegramUpdate(parsed.data).catch((error) =>
        console.error("[telegram] komut işlenemedi", error),
      ),
    );
  }
  return NextResponse.json({ ok: true });
}
