import "server-only";

import { createHmac } from "node:crypto";

const MAX_ATTEMPTS = 3;
const ATTEMPT_TIMEOUT_MS = 10_000;
const RETRY_BASE_DELAY_MS = 1_000;
const MAX_RETRY_DELAY_MS = 30_000;

export function isTelegramEnabled(): boolean {
  return (
    process.env.TELEGRAM_ENABLED !== "false" &&
    Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()) &&
    Boolean(process.env.TELEGRAM_CHAT_ID?.trim())
  );
}

export type InlineButton = { text: string } & ({ callback_data: string } | { url: string });
export type InlineKeyboard = InlineButton[][];

type TelegramPayload = {
  ok?: boolean;
  description?: string;
  parameters?: { retry_after?: number };
  result?: unknown;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

/**
 * Telegram Bot API çağrısı. Geçici ağ hataları, 5xx ve 429 yanıtlarında geri
 * çekilmeli (backoff) tekrar dener. Token yoksa çağrılmamalıdır.
 */
async function callTelegram<T>(method: string, body: Record<string, unknown> | FormData): Promise<T> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN tanımlı değil");
  const api = process.env.TELEGRAM_API_URL?.trim() || "https://api.telegram.org";
  const isForm = body instanceof FormData;

  let lastError: Error = new Error("Telegram gönderim başarısız");

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    let response: Response;
    let payload: TelegramPayload | null;
    try {
      response = await fetch(`${api}/bot${token}/${method}`, {
        method: "POST",
        ...(isForm
          ? { body }
          : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(isForm ? 3 * ATTEMPT_TIMEOUT_MS : ATTEMPT_TIMEOUT_MS),
      });
      payload = (await response.json().catch(() => null)) as TelegramPayload | null;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("Telegram ağ hatası");
      if (attempt < MAX_ATTEMPTS) await sleep(RETRY_BASE_DELAY_MS * attempt);
      continue;
    }

    if (response.ok && payload?.ok) return payload.result as T;

    lastError = new Error(
      `Telegram ${response.status}: ${payload?.description ?? "gönderim başarısız"}`,
    );
    if (attempt === MAX_ATTEMPTS || !isRetryableStatus(response.status)) throw lastError;
    const retryAfter = payload?.parameters?.retry_after;
    await sleep(
      retryAfter && retryAfter > 0
        ? Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS)
        : RETRY_BASE_DELAY_MS * attempt,
    );
  }

  throw lastError;
}

/** Yapılandırılmış tek sohbet; bot başka hiçbir sohbete yazmaz. */
export function telegramChatId(): string {
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!chatId) throw new Error("TELEGRAM_CHAT_ID tanımlı değil");
  return chatId;
}

export async function sendTelegramMessage(html: string, keyboard?: InlineKeyboard): Promise<void> {
  await callTelegram("sendMessage", {
    chat_id: telegramChatId(),
    text: html,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    ...(keyboard?.length ? { reply_markup: { inline_keyboard: keyboard } } : {}),
  });
}

export async function editTelegramKeyboard(messageId: number, keyboard: InlineKeyboard): Promise<void> {
  await callTelegram("editMessageReplyMarkup", {
    chat_id: telegramChatId(),
    message_id: messageId,
    reply_markup: { inline_keyboard: keyboard },
  });
}

export async function answerTelegramCallback(id: string, text?: string): Promise<void> {
  await callTelegram("answerCallbackQuery", { callback_query_id: id, ...(text ? { text } : {}) });
}

export async function sendTelegramDocument(
  file: Buffer,
  filename: string,
  caption: string,
): Promise<void> {
  const form = new FormData();
  form.set("chat_id", telegramChatId());
  form.set("caption", caption);
  form.set("document", new Blob([new Uint8Array(file)], { type: "application/pdf" }), filename);
  await callTelegram("sendDocument", form);
}

// ---------- Webhook ----------

/** Telegram her istekte bu değeri başlıkta geri yollar; ayrı bir env gerekmez. */
export function telegramWebhookSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET tanımlı değil");
  return createHmac("sha256", secret).update("telegram-webhook").digest("hex");
}

export async function enableTelegramWebhook(
  url: string,
  commands: { command: string; description: string }[],
): Promise<void> {
  await callTelegram("setWebhook", {
    url,
    secret_token: telegramWebhookSecret(),
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: true,
  });
  await callTelegram("setMyCommands", { commands });
}

export async function disableTelegramWebhook(): Promise<void> {
  await callTelegram("deleteWebhook", { drop_pending_updates: true });
}

export type TelegramWebhookInfo = {
  url: string;
  pending_update_count: number;
  last_error_message?: string;
};

export async function getTelegramWebhook(): Promise<TelegramWebhookInfo> {
  return callTelegram<TelegramWebhookInfo>("getWebhookInfo", {});
}
