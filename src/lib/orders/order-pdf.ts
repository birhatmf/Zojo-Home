import "server-only";

import path from "node:path";

import { readFile } from "node:fs/promises";

import PDFDocument from "pdfkit";
import sharp from "sharp";

import { formatPrice } from "@/lib/format";
import { formatDate, ORDER_STATUS_LABELS } from "@/lib/order-status";
import type { OrderDocument } from "@/lib/orders/document";
import { htmlToBlocks } from "@/lib/orders/html-blocks";
import { displayName } from "@/lib/product";
import { mediaDir } from "@/lib/storage";

const font = (file: string) => path.join(process.cwd(), "public", "fonts", file);

const INK = "#14261d";
const MUTED = "#4d6156";
const LINE = "#cdd7cc";
const PINE = "#17352a";
const ACCENT = "#c2165a";
const MARGIN = 48;

// Gövde yazı tipinde ₺ simgesi yok.
const tl = (text: string) => text.replace(/₺\s?([\d.,]*\d)/g, "$1 TL");
const money = (value: Parameters<typeof formatPrice>[0]) => tl(formatPrice(value));

/** T.C. kimlik no belgede açık yazılmaz: belge paylaşılabilir. */
const maskTc = (value: string) => `${value.slice(0, 3)}******${value.slice(-2)}`;

const PHOTO = 52;

/**
 * Ürün fotoğrafını PDF'in okuyabildiği JPEG'e çevirir (PDF, WebP/AVIF
 * göremez). Bulunamazsa ya da bozuksa belge fotoğrafsız üretilir.
 */
async function loadPhoto(url: string | null): Promise<Buffer | null> {
  if (!url) return null;
  const file = path.basename(url);
  if (!/^[a-z0-9._-]+$/i.test(file)) return null;
  try {
    const source = await readFile(path.join(mediaDir(), file));
    return await sharp(source)
      .rotate()
      .resize(160, 160, { fit: "cover" })
      .jpeg({ quality: 82 })
      .toBuffer();
  } catch {
    return null;
  }
}

export async function renderOrderPdf(document: OrderDocument): Promise<Buffer> {
  const photos = await Promise.all(document.photos.map(loadPhoto));
  const { order, settings, contracts, bankAccounts } = document;
  const siteName = settings.siteName || "Pink Home";
  const pdf = new PDFDocument({
    size: "A4",
    margins: { top: MARGIN, left: MARGIN, right: MARGIN, bottom: 64 },
    bufferPages: true,
    font: font("HankenGrotesk_400Regular.ttf"),
    info: { Title: `${order.orderNumber} sipariş belgesi`, Author: siteName },
    lang: "tr",
  });
  pdf.registerFont("body", font("HankenGrotesk_400Regular.ttf"));
  pdf.registerFont("bold", font("HankenGrotesk_700Bold.ttf"));
  pdf.registerFont("display", font("YsabeauOffice_500Medium.ttf"));

  const chunks: Buffer[] = [];
  const finished = new Promise<Buffer>((resolve, reject) => {
    pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);
  });

  const width = pdf.page.width - MARGIN * 2;
  const bottom = pdf.page.height - 64;
  const ensure = (height: number) => {
    if (pdf.y + height > bottom) pdf.addPage();
  };
  const rule = (color = LINE) => {
    pdf.moveTo(MARGIN, pdf.y).lineTo(MARGIN + width, pdf.y).lineWidth(0.7).stroke(color);
  };
  const heading = (text: string) => {
    ensure(70);
    pdf.moveDown(1.2).font("display").fontSize(16).fillColor(INK).text(text, MARGIN, pdf.y, { width });
    pdf.moveDown(0.3);
    rule(INK);
    pdf.moveDown(0.6);
  };
  /** Yan yana iki bilgi kutusu; hangisi uzunsa oradan devam eder. */
  const columns = (parts: { title: string; lines: string[] }[]) => {
    const gap = 28;
    const columnWidth = (width - gap * (parts.length - 1)) / parts.length;
    ensure(90);
    const top = pdf.y;
    let end = top;
    parts.forEach((part, index) => {
      const x = MARGIN + index * (columnWidth + gap);
      pdf.font("bold").fontSize(9.5).fillColor(INK).text(part.title, x, top, { width: columnWidth });
      pdf.font("body").fontSize(9.5).fillColor(MUTED);
      for (const line of part.lines) pdf.text(line, x, pdf.y + 2, { width: columnWidth });
      end = Math.max(end, pdf.y);
    });
    pdf.x = MARGIN;
    pdf.y = end;
  };

  // ---------- Kapak şeridi ----------
  pdf.rect(0, 0, pdf.page.width, 112).fill(PINE);
  pdf.font("display").fontSize(26).fillColor("#f4f7f2").text(siteName, MARGIN, 34);
  pdf.font("body").fontSize(10).fillColor("#ffb3cb").text("Sipariş belgesi", MARGIN, 70);
  pdf.font("bold").fontSize(13).fillColor("#f4f7f2").text(order.orderNumber, MARGIN, 40, { width, align: "right" });
  pdf.font("body").fontSize(10).text(formatDate(order.createdAt), MARGIN, 60, { width, align: "right" });
  pdf.text(ORDER_STATUS_LABELS[order.status], MARGIN, 76, { width, align: "right" });
  pdf.y = 136;

  // ---------- Taraflar ----------
  const buyer = `${order.customerFirstName} ${order.customerLastName}`;
  columns([
    {
      title: "Satıcı",
      lines: [
        settings.companyLegalName || siteName,
        settings.address,
        settings.taxOffice && settings.taxNumber
          ? `Vergi dairesi / no: ${settings.taxOffice} / ${settings.taxNumber}`
          : "",
        settings.phone,
        settings.email,
      ].filter(Boolean),
    },
    { title: "Alıcı ve teslimat", lines: [buyer, document.address, order.phone, order.email ?? ""].filter(Boolean) },
    {
      title: "Fatura",
      lines:
        order.invoiceType === "CORPORATE"
          ? [
              order.companyName ?? "",
              `Vergi dairesi / no: ${order.taxOffice ?? "-"} / ${order.taxNumber ?? "-"}`,
              order.invoiceAddress ?? "",
            ].filter(Boolean)
          : [
              buyer,
              order.tcNumber ? `T.C. kimlik no: ${maskTc(order.tcNumber)}` : "",
              order.invoiceAddress ?? "",
            ].filter(Boolean),
    },
  ]);

  // ---------- Ürünler ----------
  heading("Ürünler");
  const priceWidth = 86;
  const nameWidth = width - priceWidth * 2 - 44;
  const cells = (y: number, quantity: string, unit: string, total: string) => {
    pdf.text(quantity, MARGIN + nameWidth, y, { width: 44, align: "center" });
    pdf.text(unit, MARGIN + nameWidth + 44, y, { width: priceWidth, align: "right" });
    pdf.text(total, MARGIN + nameWidth + 44 + priceWidth, y, { width: priceWidth, align: "right" });
  };
  let y = pdf.y;
  pdf.font("body").fontSize(9).fillColor(MUTED).text("Ürün", MARGIN, y, { width: nameWidth });
  cells(y, "Adet", "Birim fiyat", "Tutar");
  pdf.moveDown(0.5);
  order.items.forEach((item, index) => {
    const photo = photos[index];
    const indent = photo ? PHOTO + 12 : 0;
    const textWidth = nameWidth - 10 - indent;
    ensure(photo ? PHOTO + 16 : 48);
    y = pdf.y;
    if (photo) pdf.image(photo, MARGIN, y, { fit: [PHOTO, PHOTO] });
    pdf.font("bold").fontSize(10.5).fillColor(INK).text(displayName(item.productName), MARGIN + indent, y, { width: textWidth });
    pdf.font("body").fontSize(9).fillColor(MUTED).text(
      [item.productCode, document.details[index]].filter(Boolean).join(" · "),
      MARGIN + indent,
      pdf.y + 1,
      { width: textWidth },
    );
    const end = Math.max(pdf.y, photo ? y + PHOTO : 0);
    pdf.fontSize(10.5).fillColor(INK);
    cells(y, String(item.quantity), money(item.unitPrice), money(item.totalPrice));
    pdf.y = end + 7;
    rule();
    pdf.y += 7;
  });
  pdf.font("body").fontSize(9.5).fillColor(MUTED).text("Nakliye toplama dahil değildir.", MARGIN, pdf.y + 4, { width: width / 2 });
  pdf.moveUp();
  pdf.font("display").fontSize(18).fillColor(ACCENT).text(`Toplam ${money(order.total)}`, MARGIN, pdf.y - 4, { width, align: "right" });

  // ---------- Ödeme ----------
  heading("Ödeme");
  const paid = order.payments[0];
  pdf.font("body").fontSize(10).fillColor(INK).text(
    [
      document.paymentLabel,
      paid || order.paidAt ? "Ödeme alındı" : "Ödeme bekleniyor",
      paid?.installment && paid.installment > 1 ? `${paid.installment} taksit` : "",
    ]
      .filter(Boolean)
      .join(" · "),
    MARGIN,
    pdf.y,
    { width },
  );
  if (!paid && !order.paidAt && order.status !== "CANCELLED") {
    for (const account of bankAccounts) {
      ensure(40);
      pdf.moveDown(0.5).font("bold").text(`${account.bankName} · ${account.accountHolder}`);
      pdf.font("body").text(account.iban);
    }
    if (bankAccounts.length > 0) {
      pdf.moveDown(0.4).fillColor(MUTED).text(`Açıklamaya ${order.orderNumber} yazmanız yeterli.`);
    }
  }

  const bullet = (marker: string, write: (x: number, w: number) => void) => {
    const top = pdf.y;
    pdf.font("body").text(marker, MARGIN + 4, top, { width: 18 });
    pdf.y = top;
    write(MARGIN + 22, width - 22);
    pdf.x = MARGIN;
  };

  if (document.notes.length > 0) {
    heading("Sipariş koşulları");
    pdf.fontSize(10).fillColor(INK);
    for (const note of document.notes) {
      ensure(30);
      bullet("•", (x, w) => pdf.text(note, x, pdf.y, { width: w }));
      pdf.moveDown(0.3);
    }
  }
  if (order.customerNote) {
    heading("Sipariş notunuz");
    pdf.font("body").fontSize(10).fillColor(INK).text(order.customerNote, { width });
  }

  if (contracts.length > 0) {
    heading("Kabul edilen sözleşmeler");
    pdf.font("body").fontSize(10).fillColor(INK);
    for (const contract of contracts) {
      ensure(20);
      bullet("•", (x, w) => pdf.text(contract.title, x, pdf.y, { width: w }));
    }
    if (document.acceptedAt) {
      pdf.moveDown(0.5).fontSize(9).fillColor(MUTED).text(
        `Elektronik onay: ${formatDate(document.acceptedAt)}${order.consentIp ? ` · IP ${order.consentIp.replace("::ffff:", "")}` : ""}. Metinlerin tamamı aşağıdadır.`,
        MARGIN,
        pdf.y,
        { width },
      );
    }
  }

  // ---------- Sözleşme metinleri ----------
  for (const contract of contracts) {
    ensure(180);
    pdf.moveDown(2.5);
    rule(INK);
    pdf.y += 14;
    pdf.font("display").fontSize(22).fillColor(INK).text(contract.title, MARGIN, pdf.y, { width });
    if (contract.outdated) {
      pdf.moveDown(0.4).font("body").fontSize(9).fillColor(ACCENT).text(
        "Bu metin siparişten sonra güncellenmiştir; burada güncel hali yer alır.",
        { width },
      );
    }
    pdf.moveDown(0.8);
    for (const block of htmlToBlocks(tl(contract.html))) {
      const isHeading = block.type === "heading";
      ensure(isHeading ? 52 : 26);
      if (isHeading) pdf.moveDown(0.5);
      pdf.fontSize(isHeading ? 11.5 : 9.5).fillColor(INK);
      const write = (x: number, w: number) => {
        block.runs.forEach((run, index) => {
          pdf.font(isHeading || run.bold ? "bold" : "body");
          const options = { width: w, lineGap: 1.5, continued: index < block.runs.length - 1 };
          if (index === 0) pdf.text(run.text.trimStart(), x, pdf.y, options);
          else pdf.text(run.text, options);
        });
      };
      if (block.type === "item") bullet(block.marker ?? "", write);
      else write(MARGIN, width);
      pdf.moveDown(isHeading ? 0.25 : 0.45);
    }
  }

  // ---------- Sayfa altı ----------
  const pages = pdf.bufferedPageRange();
  for (let index = 0; index < pages.count; index++) {
    pdf.switchToPage(index);
    // Alt boşluğa yazarken yeni sayfa açılmasın.
    pdf.page.margins.bottom = 0;
    pdf.font("body").fontSize(8).fillColor(MUTED);
    const footerY = pdf.page.height - 36;
    pdf.text(`${siteName} · ${order.orderNumber}`, MARGIN, footerY, { width, lineBreak: false });
    pdf.text(`${index + 1} / ${pages.count}`, MARGIN, footerY, { width, align: "right" });
  }

  pdf.end();
  return finished;
}
