import { NextResponse, type NextRequest } from "next/server";

import { getOrderDocument } from "@/lib/orders/document";
import { renderOrderPdf } from "@/lib/orders/order-pdf";
import { rateLimit } from "@/lib/rate-limit";

// Bağlantı doğrudan tarayıcıda açılır; hata JSON değil, okunur metin olmalı.
function message(text: string, status: number, headers?: Record<string, string>) {
  return new NextResponse(text, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

/**
 * Sipariş belgesi (PDF). Durum sayfası gibi tahmin edilemez `accessToken` ile
 * yetkilendirilir; misafir müşteri de indirebilir.
 */
export async function GET(request: NextRequest) {
  const orderNumber = request.nextUrl.searchParams.get("order");
  const token = request.nextUrl.searchParams.get("token");
  const document = orderNumber && token ? await getOrderDocument(orderNumber, token) : null;
  if (!document) {
    return message("Sipariş belgesi bulunamadı. Bağlantıyı kontrol edin veya bize yazın.", 404);
  }

  // Sınır sipariş başınadır: aynı ağdaki müşteriler birbirini engellemez.
  const limit = rateLimit(`order-document:${document.order.id}`, 15, 60_000);
  if (!limit.ok) {
    return message("Belge çok sık istendi. Bir dakika sonra tekrar deneyin.", 429, {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  const pdf = await renderOrderPdf(document);
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="siparis-${document.order.orderNumber.replace(/[^\w-]/g, "")}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
