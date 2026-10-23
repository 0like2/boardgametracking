import assert from "node:assert/strict";
import test from "node:test";
import { boardlifeId, candidatesFromText, mergeCandidates } from "../src/lib/catalog-paste.ts";

test("Boardlife links accept canonical and collection forms without accepting lookalike hosts", () => {
  assert.equal(boardlifeId("https://boardlife.co.kr/game/17173/credits"), "17173");
  assert.equal(boardlifeId("?game=17173"), "17173");
  assert.equal(boardlifeId("/game/17173"), "17173");
  for (const input of ["https://boardlife.co.kr.evil.test/game/1", "https://boardlife.co.kr@evil.test/game/1", "javascript:alert(1)", "http://boardlife.co.kr/game/1", "https://boardlife.co.kr:3000/game/1", "https://boardlife.co.kr/game/0", "https://boardlife.co.kr/game/01", "https://boardlife.co.kr/game/1234567890123", "https://boardlife.co.kr/game/123evil", "https://boardlife.co.kr/collection"]) assert.equal(boardlifeId(input), null, input);
});

test("pasted lists retain names, remove duplicate IDs, and never guess IDs from game names", () => {
  assert.deepEqual(candidatesFromText("테스트 게임\thttps://boardlife.co.kr/game/10\nhttps://boardlife.co.kr/collection?game=10\nhttps://boardlife.co.kr/game/20\n이름만 있는 게임"), [{ id: "10", nameKr: "테스트 게임" }, { id: "20", nameKr: "" }]);
  assert.deepEqual(candidatesFromText("https://evil.test/game/1"), []);
  assert.deepEqual(mergeCandidates([{ id: "1", nameKr: "" }], [{ id: "1", nameKr: "게임 이름" }]), [{ id: "1", nameKr: "게임 이름" }]);
});

test("JSON files require valid IDs and strip untrusted metadata", () => {
  assert.deepEqual(candidatesFromText('{"games":[{"id":"5","nameKr":" 게임 ","imageUrl":"http://localhost/private"}]}'), [{ id: "5", nameKr: "게임" }]);
  assert.throws(() => candidatesFromText('{"games":[{"id":"bad","nameKr":"test"}]}'));
  assert.throws(() => candidatesFromText('{"games":"wrong"}'));
  assert.throws(() => candidatesFromText('{invalid'));
});
