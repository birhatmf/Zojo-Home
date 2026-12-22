import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildNewOrderTelegramMessage,
  maskTc,
  paymentMethodOf,
  type MessageOrder,
} from "./telegram-message";

const base: MessageOrder = {
  id: "11111111-1111-1111-1111-111111111111",
  orderNumber: "PNK-2026-000100",
  customerFirstName: "Ayşe <b>",
  customerLastName: "Yılmaz",
  phone: "+905321112233",
  email: "ayse@example.test",
  city: "İzmir",
  district: "Çeşme",
  address: "Deneme Sokak No 1",
  postalCode: "35930",
  invoiceType: "INDIVIDUAL",
  tcNumber: "10000000146",
  companyName: null,
  taxOffice: null,
  taxNumber: null,
  total: { toString: () => "69500" },
  customerNote: null,
  paidAt: null,
  acceptedTerms: { paymentMethod: "CARD" },
  items: [{ productName: "Olive Köşe", productCode: "PNK295", quantity: 1, totalPrice: { toString: () => "69500" } }],
  payments: [],
};

test("ödeme onayında başlık 'Ödeme alındı' olur ve ödendi görünür", () => {
  const text = buildNewOrderTelegramMessage({ ...base, paidAt: new Date() }, {}, "paid");
  assert.match(text, /Ödeme alındı/);
  assert.match(text, /Kredi kartı · ✅ ödendi/);
});

test("kart siparişi ödenmeden 'bekleniyor' olarak yazılır", () => {
  const text = buildNewOrderTelegramMessage(base, {}, "created");
  assert.match(text, /Yeni sipariş/);
  assert.match(text, /⏳ ödeme bekleniyor/);
});

test("T.C. kimlik no tam yazılmaz, maskelenir", () => {
  const text = buildNewOrderTelegramMessage(base, {});
  assert.doesNotMatch(text, /10000000146/);
  assert.match(text, /T\.C\. 100\*\*\*\*\*\*46/);
  assert.equal(maskTc("10000000146"), "100******46");
});

test("kurumsal faturada ünvan ve vergi bilgisi yer alır", () => {
  const text = buildNewOrderTelegramMessage(
    { ...base, invoiceType: "CORPORATE", companyName: "Örnek Ltd", taxOffice: "Çeşme", taxNumber: "1234567890" },
    {},
  );
  assert.match(text, /Kurumsal: Örnek Ltd · VD Çeşme \/ VKN 1234567890/);
});

test("tam adres, posta kodu, e-posta ve ürün kodu eklenir; kullanıcı girdisi kaçışlanır", () => {
  const text = buildNewOrderTelegramMessage(base, {});
  assert.match(text, /Deneme Sokak No 1, Çeşme \/ İzmir 35930/);
  assert.match(text, /ayse@example\.test/);
  assert.match(text, /<code>PNK295<\/code>/);
  assert.match(text, /Ayşe &lt;b&gt;/);
});

test("eski sipariş (ödeme kaydı var, yöntem yok) kart sayılır", () => {
  assert.equal(paymentMethodOf({ acceptedTerms: null, payments: [{ installment: null }] }), "CARD");
  assert.equal(paymentMethodOf({ acceptedTerms: null, payments: [] }), "TRANSFER");
});

test("mesaj Telegram sınırını (4096) aşmaz", () => {
  const items = Array.from({ length: 200 }, (_, index) => ({
    productName: `Uzun ürün adı ${index} ${"x".repeat(60)}`,
    productCode: `PNK${index}`,
    quantity: 1,
    totalPrice: { toString: () => "1000" },
  }));
  const text = buildNewOrderTelegramMessage({ ...base, items }, {});
  assert.ok(text.length <= 4000, `uzunluk ${text.length}`);
  assert.match(text, /ürün daha/);
});
