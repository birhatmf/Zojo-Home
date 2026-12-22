-- Yeni sipariş Telegram bildirimi idempotency: aynı sipariş için tek bildirim.
ALTER TABLE "orders" ADD COLUMN "telegramNotifiedAt" TIMESTAMP(3);
