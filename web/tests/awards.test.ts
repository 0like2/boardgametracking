import assert from "node:assert/strict";
import test from "node:test";

import { parseAwardAction, validUuid } from "../src/lib/awards.ts";

const games = new Set(["game-1", "game-2"]);

test("legacy votes default to the game poll and malformed IDs are rejected", () => {
  assert.deepEqual(parseAwardAction({ action: "vote", gameId: "game-1" }, games).value, { action: "vote", gameId: "game-1", category: "game" });
  assert.match(parseAwardAction({ action: "vote", gameId: "missing" }, games).error ?? "", /목록/);
});

test("message cleans whitespace and allows an optional current game", () => {
  assert.deepEqual(parseAwardAction({ action: "message", nickname: " 참깨 ", body: " 정말   재밌어요 ", gameId: "game-2" }, games).value, {
    action: "message", nickname: "참깨", body: "정말 재밌어요", gameId: "game-2",
  });
  assert.equal(parseAwardAction({ action: "message", nickname: "참깨", body: "한마디", gameId: null }, games).value?.action, "message");
});

test("message rejects contact details, links, repetition and excess length", () => {
  for (const body of ["test@example.com", "https://example.com", "010-1234-5678", "ㅋㅋㅋㅋㅋㅋㅋㅋ", "반복 반복 반복 반복"]) {
    assert.ok(parseAwardAction({ action: "message", nickname: "참깨", body }, games).error, body);
  }
  assert.match(parseAwardAction({ action: "message", nickname: "참깨", body: "가".repeat(81) }, games).error ?? "", /80자/);
});

test("hide requires a UUID and cookie identifiers use UUID format", () => {
  const id = "10000000-0000-4000-8000-000000000001";
  assert.equal(parseAwardAction({ action: "hide", id }, games).value?.action, "hide");
  assert.equal(parseAwardAction({ action: "hide", id: "no" }, games).value, null);
  assert.equal(validUuid(id), true);
  assert.equal(validUuid("no"), false);
});

test("write-ins are normalized and reject contact information or missing categories", () => {
  assert.deepEqual(parseAwardAction({ action:"nominate", category:"wish", title:"  다음   한 판  " },games).value,
    {action:"nominate",category:"wish",title:"다음 한 판"});
  for (const title of ["", "https://evil.test", "010-1234-5678", "<img src=x>", "x".repeat(91)]) {
    assert.equal(parseAwardAction({action:"nominate",category:"game",title},games).value,null);
  }
  for (const category of ["__proto__", "2025", null, 1]) {
    assert.equal(parseAwardAction({action:"vote", category, gameId:"game-1"},games).value,null);
  }
});
