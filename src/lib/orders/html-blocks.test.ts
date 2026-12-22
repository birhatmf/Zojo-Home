import assert from "node:assert/strict";
import { test } from "node:test";

import { htmlToBlocks } from "./html-blocks";

const flat = (html: string) =>
  htmlToBlocks(html).map((block) => [
    block.type,
    block.marker ?? "",
    block.runs.map((run) => (run.bold ? `*${run.text}*` : run.text)).join(""),
  ]);

test("htmlToBlocks: başlık, kalın yazı, iç içe liste paragrafı", () => {
  assert.deepEqual(
    flat(
      "PİNK HOME<h2>Sözleşme</h2><p><strong>1.1.</strong> SATICI &amp; ALICI</p>" +
        "<ul><li><p>Adres: Çeşme</p></li><li>Telefon</li></ul><ol><li>Bir</li><li>İki</li></ol><p></p>",
    ),
    [
      ["paragraph", "", "PİNK HOME"],
      ["heading", "", "Sözleşme"],
      ["paragraph", "", "*1.1.* SATICI & ALICI"],
      ["item", "•", "Adres: Çeşme"],
      ["item", "•", "Telefon"],
      ["item", "1.", "Bir"],
      ["item", "2.", "İki"],
    ],
  );
});
