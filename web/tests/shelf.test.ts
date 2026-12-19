import assert from "node:assert/strict";
import test from "node:test";

import { compareLocations, shelfLabel } from "../src/lib/shelf-order.ts";
import { parseShelfAction } from "../src/lib/shelf.ts";

const ids = new Set(["game-1"]);

test("shelf input normalizes safe locations and accepts removal", () => {
  assert.deepEqual(
    parseShelfAction({ gameId: "game-1", bookcase: "  거실  책장 ", row: 2, slot: " 왼쪽 ", isPublic: true }, ids).value,
    { gameId: "game-1", bookcase: "거실 책장", row: 2, slot: "왼쪽", isPublic: true },
  );
  assert.deepEqual(parseShelfAction({ gameId: "game-1", remove: true }, ids).value, { gameId: "game-1", remove: true });
});

test("shelf input rejects unknown games and unsafe or invalid locations", () => {
  const valid = { gameId: "game-1", bookcase: "A", row: 1, slot: "3칸", isPublic: false };
  assert.equal(parseShelfAction({ ...valid, gameId: "other" }, ids).value, null);
  for (const bookcase of ["", "가".repeat(13), "https://bad.test", "010-1234-5678", "A\nB"]) {
    assert.equal(parseShelfAction({ ...valid, bookcase }, ids).value, null);
  }
  for (const slot of ["가".repeat(13), "www.bad.test", "010 1234 5678", "A\u0000B"]) {
    assert.equal(parseShelfAction({ ...valid, slot }, ids).value, null);
  }
  for (const row of [-1, 1.5, 31, "2"]) assert.equal(parseShelfAction({ ...valid, row }, ids).value, null);
  assert.equal(parseShelfAction({ ...valid, isPublic: "yes" }, ids).value, null);
});

test("top stacks are separate from the first shelf, numbered cases and slots sort naturally", () => {
  const top = { gameId: "game-1", bookcase: "A2", row: 0, slot: "왼쪽", isPublic: false };
  assert.deepEqual(parseShelfAction(top, ids).value, top);
  assert.equal(shelfLabel(top), "A2 책장 · 맨 위 · 왼쪽");
  const first = { ...top, row: 1 };
  assert.ok(compareLocations(top, first) < 0);
  assert.ok(compareLocations(first, { ...top, bookcase: "A10" }) < 0);
  assert.ok(compareLocations(first, { ...first, slot: "오른쪽" }) < 0);
  assert.ok(compareLocations(first, undefined) < 0);
  assert.equal(compareLocations(undefined, undefined), 0);
  assert.equal(shelfLabel({ ...first, bookcase: "왼쪽 책장", slot: "" }), "왼쪽 책장 · 1단");
});
