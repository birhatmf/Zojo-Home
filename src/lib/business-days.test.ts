import assert from "node:assert/strict";
import { test } from "node:test";

import {
  addBusinessDays,
  dayStart,
  estimatedReadyDate,
  monthStart,
  productionDays,
  weekStart,
} from "./business-days";
import { carrierLabel, trackingUrl } from "./shipping";

const at = (text: string) => new Date(`${text}+03:00`);

test("productionDays: katalogdaki yazımlar", () => {
  assert.equal(productionDays("15-20 iş günüdür."), 20);
  assert.equal(productionDays("30-45 İş Günü"), 45);
  assert.equal(productionDays("20 iş günü"), 20);
  assert.equal(productionDays("Ocak 15 haftası"), null);
  assert.equal(productionDays(null), null);
});

test("gün, hafta ve ay başlangıcı Türkiye saatine göre", () => {
  // 22 Aralık 00:30 TR = 21 Aralık 21:30 UTC
  assert.deepEqual(dayStart(at("2026-12-22T00:30:00")), at("2026-12-22T00:00:00"));
  assert.deepEqual(weekStart(at("2026-12-27T23:00:00")), at("2026-12-21T00:00:00"));
  assert.deepEqual(monthStart(at("2026-01-01T01:00:00"), -1), at("2025-12-01T00:00:00"));
});

test("addBusinessDays hafta sonunu atlar", () => {
  // Cuma + 1 iş günü = Pazartesi
  assert.deepEqual(addBusinessDays(at("2026-12-25T15:00:00"), 1), at("2026-12-28T00:00:00"));
});

test("estimatedReadyDate en uzun süreli ürünü ve ödeme tarihini esas alır", () => {
  const item = (productionTime: string | null) => ({ product: { productionTime } });
  const order = { createdAt: at("2026-12-01T10:00:00"), paidAt: at("2026-12-21T10:00:00") };
  assert.deepEqual(
    estimatedReadyDate({ ...order, items: [item("1 iş günü"), item("3-5 iş günü")] }),
    at("2026-12-28T00:00:00"),
  );
  assert.equal(estimatedReadyDate({ ...order, items: [item(null), { product: null }] }), null);
});

test("kargo: takip bağlantısı yalnızca bilinen firmada", () => {
  assert.match(trackingUrl({ shippingCarrier: "ARAS", trackingNumber: "12 3" })!, /code=12%203$/);
  assert.equal(trackingUrl({ shippingCarrier: "NAKLIYE", trackingNumber: "123" }), null);
  assert.equal(carrierLabel({ shippingCarrier: "NAKLIYE", trackingNumber: null }), "Nakliye / ambar");
});
