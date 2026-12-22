import assert from "node:assert/strict";
import { test } from "node:test";

import { dimensionLabel, parseDimensions, productPieces } from "./dimensions";
import { displayName } from "./product";

test("parseDimensions: gerçek katalog yazımları", () => {
  assert.deepEqual(
    parseDimensions("100x200cm Masa , 50x55cm Sandalye").map((p) => [p.label, p.width, p.depth]),
    [["Masa", 200, 100], ["Sandalye", 55, 50]],
  );
  const set = parseDimensions("85cm Çap 2 adet Berjer 85x220cm Üçlü Koltuk  80x120cm Sehpa Dahildir.");
  assert.deepEqual(set.map((p) => [p.label, p.width, p.round]), [
    ["Berjer", 85, true], ["Berjer", 85, true], ["Üçlü Koltuk", 220, false], ["Sehpa", 120, false],
  ]);
  assert.deepEqual(parseDimensions("150X40X85 CM").map((p) => [p.width, p.depth]), [[150, 40]]);
  assert.equal(parseDimensions("270x270cm", "Olive Köşe Takımı")[0].corner, true);
  assert.equal(parseDimensions("50x500cm Sandalye").length, 0);
  assert.deepEqual(parseDimensions("100x200 cm masa 6 adet sandalye").map((p) => p.label), ["masa"]);
  const footprint = (text: string, name: string) =>
    parseDimensions(text, name).map((p) => [p.width, p.depth]);
  assert.deepEqual(footprint("150X85X35 CM", "ANTİK KESTANE KONSOL"), [[150, 35]]);
  assert.deepEqual(footprint("200X235X50 CM", "RELAX DOLAP"), [[200, 50]]);
  assert.deepEqual(footprint("200x200cm", "SERA GİYİM DOLABI"), []);
  assert.deepEqual(parseDimensions(null), []);
  assert.deepEqual(parseDimensions("Ölçüye özel"), []);
});

test("productPieces: set içeriği açıklamadan okunur, düz metin yok sayılır", () => {
  const labels = (dimensions: string, description: string) =>
    productPieces({ name: "Olive Köşe Takımı", dimensions, description }).map((p) => p.label);
  assert.deepEqual(labels("270x160x90 cm", "270x160 cm köşe 90x90 cm berjer 90x130cm sehpa"), [
    "köşe", "berjer", "sehpa",
  ]);
  assert.deepEqual(
    labels("75x150cm , 75x80cm", "75x80cm 2 Adet Tekli\n75x150cm 1 Adet İkili\n50 ve 70cm çap birer adet sehpa dahildir.\n\nÜrünler fırınlanmış rus çamından yapılmaktadır."),
    ["Tekli", "Tekli", "İkili", "sehpa", "sehpa"],
  );
  assert.equal(
    labels("150x40x90 cm", "150x40x90 cm Dresuar dış mekanlara doğal şıklık katar. Ölçüler: 150x40x90 cm").length,
    1,
  );
});

test("dimensionLabel", () => {
  assert.equal(dimensionLabel("90x180"), "180 × 90 cm");
  assert.equal(dimensionLabel(""), null);
});

test("displayName: dağınık ürün adlarını tek yazıma getirir", () => {
  assert.equal(displayName("AKDENİZ TV ÜNİTESİ"), "Akdeniz TV Ünitesi");
  assert.equal(displayName("olive köşe takımı"), "Olive Köşe Takımı");
  assert.equal(displayName("90x180 cm masa rus çamı"), "90x180 cm Masa Rus Çamı");
  assert.equal(displayName("VIP Şezlong"), "VIP Şezlong");
  assert.equal(displayName("Pink Bahçe Seti"), "Pink Bahçe Seti");
});
