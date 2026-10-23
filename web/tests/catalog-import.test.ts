import assert from "node:assert/strict";
import test from "node:test";

import { MAX_IMPORT_GAMES, validateCatalogImport } from "../src/lib/catalog-import.ts";

test("validates, trims, and deduplicates normalized catalog candidates", () => {
  assert.deepEqual(validateCatalogImport({ games: [
    { id: "123", nameKr: "  아크 노바  " },
    { id: "123", nameKr: "중복 이름" },
    { id: "9", nameKr: "티츄" },
  ] }), {
    games: [{ id: "123", nameKr: "아크 노바" }, { id: "9", nameKr: "티츄" }],
    error: null,
  });
});

test("rejects malformed fields, extra keys, controls, and oversized batches", () => {
  const invalid = [
    null,
    { games: [], extra: true },
    { games: [] },
    { games: [{ id: "", nameKr: "게임" }] },
    { games: [{ id: "0", nameKr: "게임" }] },
    { games: [{ id: "01", nameKr: "게임" }] },
    { games: [{ id: "1234567890123", nameKr: "게임" }] },
    { games: [{ id: "12x", nameKr: "게임" }] },
    { games: [{ id: "12", nameKr: " \n " }] },
    { games: [{ id: "12", nameKr: `게임\u007f` }] },
    { games: [{ id: "12", nameKr: "x".repeat(201) }] },
    { games: [{ id: "12", nameKr: "게임", imageUrl: "https://untrusted.test/x" }] },
    { games: Array.from({ length: MAX_IMPORT_GAMES + 1 }, (_, id) => ({ id: String(id), nameKr: "게임" })) },
  ];
  for (const input of invalid) assert.equal(validateCatalogImport(input).games, null);
});
