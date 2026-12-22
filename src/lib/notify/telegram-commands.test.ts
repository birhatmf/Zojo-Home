import assert from "node:assert/strict";
import { test } from "node:test";

import {
  decodeButton,
  encodeButton,
  orderNumberQuery,
  parseCarrier,
  parseCommand,
  parseStatus,
} from "./telegram-commands";

test("parseCommand: grup eki, Türkçe harf ve boşluklar", () => {
  assert.deepEqual(parseCommand("/durum@PinkBot  54   üretimde"), { name: "durum", args: ["54", "üretimde"] });
  assert.deepEqual(parseCommand("/Sipariş 54"), { name: "siparis", args: ["54"] });
  assert.equal(parseCommand("merhaba"), null);
});

test("orderNumberQuery: kısa ve tam numara", () => {
  assert.deepEqual(orderNumberQuery("54"), { endsWith: "-000054" });
  assert.deepEqual(orderNumberQuery("pnk-2026-000054"), { equals: "PNK-2026-000054" });
  assert.equal(orderNumberQuery("%"), null);
});

test("parseStatus: 'ödendi' ile 'ödeme bekleniyor' karışmaz", () => {
  assert.equal(parseStatus("ödendi"), "PAID");
  assert.equal(parseStatus("Ödeme"), "PAYMENT_PENDING");
  assert.equal(parseStatus("ÜRETİMDE"), "IN_PRODUCTION");
  assert.equal(parseStatus("kargoda"), "SHIPPED");
  assert.equal(parseStatus("belirsiz"), null);
});

test("parseCarrier", () => {
  assert.equal(parseCarrier("yurtiçi"), "YURTICI");
  assert.equal(parseCarrier("ambar"), "NAKLIYE");
  assert.equal(parseCarrier("ups"), null);
});

test("düğme verisi 64 baytı aşmaz ve geri çözülür", () => {
  const action = {
    kind: "ask",
    orderId: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
    status: "PAYMENT_PENDING",
  } as const;
  const data = encodeButton(action);
  assert.ok(Buffer.byteLength(data) <= 64);
  assert.deepEqual(decodeButton(data), action);
  assert.equal(decodeButton("do:x:PAID"), null);
  assert.equal(decodeButton("do:3f2504e0-4f89-41d3-9a0c-0305e82c3301:constructor"), null);
});
