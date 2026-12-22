import assert from "node:assert/strict";
import { test } from "node:test";

import { checkoutSchemaWithInvoice } from "./order";
import { isValidTcNumber } from "./tc-number";

const base = {
  customerFirstName: "Ayşe",
  customerLastName: "Yılmaz",
  phone: "05321112233",
  email: "a@example.test",
  city: "İzmir",
  district: "Çeşme",
  address: "Deneme Sokak No 1",
  acceptPreliminaryInfo: true,
  acceptDistanceSales: true,
  acceptKvkk: true,
  acceptPrivacy: true,
  items: [{ productId: "3f2504e0-4f89-41d3-9a0c-0305e82c3301", quantity: 1 }],
};
const errors = (extra: object) => {
  const result = checkoutSchemaWithInvoice.safeParse({ ...base, ...extra });
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
};

test("isValidTcNumber: kontrol haneleri", () => {
  assert.equal(isValidTcNumber("10000000146"), true);
  assert.equal(isValidTcNumber("10000000147"), false);
  assert.equal(isValidTcNumber("01234567890"), false);
});

test("bireysel siparişte geçerli T.C. kimlik no zorunlu", () => {
  assert.deepEqual(errors({ invoiceType: "INDIVIDUAL" }), ["tcNumber"]);
  assert.deepEqual(errors({ invoiceType: "INDIVIDUAL", tcNumber: "11111111111" }), ["tcNumber"]);
  assert.deepEqual(errors({ invoiceType: "INDIVIDUAL", tcNumber: "10000000146" }), []);
});

test("kurumsal siparişte T.C. değil fatura bilgileri zorunlu", () => {
  assert.deepEqual(errors({ invoiceType: "CORPORATE" }), ["companyName", "taxOffice", "taxNumber"]);
  assert.deepEqual(
    errors({ invoiceType: "CORPORATE", companyName: "Örnek Ltd", taxOffice: "Çeşme", taxNumber: "1234567890" }),
    [],
  );
});
