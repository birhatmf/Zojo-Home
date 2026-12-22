import assert from "node:assert/strict";
import { test } from "node:test";

import { fillContract, type ContractData } from "./legal-fill";

const data: ContractData = {
  orderNumber: "PH-2026-000001",
  date: "22 Aralık 2026",
  buyerName: "Ayşe <b>Yılmaz</b>",
  address: "Deneme Sk. 1, Çeşme / İzmir",
  phone: "0532",
  email: "a@example.test",
  items: [
    { name: "Masa", quantity: 1, unitPrice: "₺10", details: "", productionTime: "15 iş günü" },
    { name: "Sehpa", quantity: 2, unitPrice: "₺5", details: "Çam", productionTime: "15 iş günü" },
  ],
  subtotal: "₺20",
  total: "₺20",
  paymentMethod: "Havale / EFT",
  kvkkUrl: "https://example.test/kvkk",
};

test("fillContract: aynı alan etikete göre farklı dolar", () => {
  const html =
    "<li>Ürün birim fiyatı: [Tutar]</li><li>Ara toplam: [Tutar]</li><li>Kargo/teslimat bedeli: [Tutar]</li>" +
    "<li>Vergiler dâhil toplam sipariş bedeli: [Tutar]</li><li>Süre: [Tarih/süre]</li><li>Ürün adedi: [Adet]</li>";
  assert.equal(
    fillContract(html, data),
    "<li>Ürün birim fiyatı: Masa: ₺10; Sehpa: ₺5</li><li>Ara toplam: ₺20</li>" +
      "<li>Kargo/teslimat bedeli: Toplama dahil değildir, alıcıya aittir</li>" +
      "<li>Vergiler dâhil toplam sipariş bedeli: ₺20</li><li>Süre: 15 iş günü</li><li>Ürün adedi: Masa: 1; Sehpa: 2</li>",
  );
});

test("fillContract: müşteri girdisi HTML olarak yorumlanmaz, bilinmeyen alan kalır", () => {
  assert.equal(
    fillContract("<p>Adı ve soyadı: [Alıcı adı soyadı] [Başka]</p>", data),
    "<p>Adı ve soyadı: Ayşe &lt;b&gt;Yılmaz&lt;/b&gt; [Başka]</p>",
  );
});
