import "server-only";

const TELEGRAM_API = "https://api.telegram.org";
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

type TelegramPayload = {
  ok?: boolean;
  description?: string;
  parameters?: { retry_after?: number };
  result?: { message_id?: number };
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

/**
 * Telegram Bot API üzerinden HTML biçimli tek mesaj gönderir.
 * Geçici ağ hataları, 5xx ve 429 yanıtlarında geri çekilmeli (backoff) tekrar
 * dener. Token/chat id yoksa çağrılmamalıdır (bkz. isTelegramEnabled).
 */
export async function sendTelegramMessage(html: string): Promise<number> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN tanımlı değil");
  if (!chatId) throw new Error("TELEGRAM_CHAT_ID tanımlı değil");

  let lastError: Error = new Error("Telegram gönderim başarısız");

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    let response: Response;
    let payload: TelegramPayload | null;
    try {
      response = await fetch(`${TELEGRAM_API}/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: html,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
      });
      payload = (await response.json().catch(() => null)) as TelegramPayload | null;
    } catch (error) {
      lastError =
        error instanceof Error ? error : new Error("Telegram ağ hatası");
      if (attempt < MAX_ATTEMPTS) {
        await sleep(RETRY_BASE_DELAY_MS * attempt);
        continue;
      }
      break;
    }

    if (!response.ok || !payload?.ok) {
      lastError = new Error(
        `Telegram ${response.status}: ${payload?.description ?? "gönderim başarısız"}`,
      );
      if (attempt < MAX_ATTEMPTS && isRetryableStatus(response.status)) {
        const retryAfter = payload?.parameters?.retry_after;
        const delay =
          retryAfter && retryAfter > 0
            ? Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS)
            : RETRY_BASE_DELAY_MS * attempt;
        await sleep(delay);
        continue;
      }
      throw lastError;
    }

    return payload.result?.message_id ?? 0;
  }

  throw lastError;
}
