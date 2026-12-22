import assert from "node:assert/strict";
import { test } from "node:test";

import { FOLD_FROM, FOLD_TO, fold, likePattern, phoneDigits, searchTokens } from "./search";

test("fold: Türkçe karakterler ve harf büyüklüğü yok sayılır", () => {
  assert.equal(FOLD_FROM.length, FOLD_TO.length);
  assert.equal(fold("Çalışma MASASI"), "calisma masasi");
  assert.equal(fold("IŞIK İç"), fold("ışık iç"));
});

test("searchTokens: kelimelere böler, boşlukları atar", () => {
  assert.deepEqual(searchTokens("  Ahmet   Yılmaz "), ["ahmet", "yilmaz"]);
  assert.deepEqual(searchTokens("   "), []);
});

test("likePattern: joker karakterleri kaçırır", () => {
  assert.equal(likePattern("%50_"), "%\\%50\\_%");
});

test("phoneDigits: farklı yazımlar aynı sonuca iner", () => {
  for (const input of ["0532 111 22 33", "+90 (532) 111-22-33", "905321112233", "5321112233"]) {
    assert.equal(phoneDigits(input), "5321112233");
  }
  assert.equal(phoneDigits("PH-2026-000012"), null);
  assert.equal(phoneDigits("12"), null);
});
