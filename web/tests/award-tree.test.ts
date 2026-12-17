import { strict as assert } from "node:assert";
import test from "node:test";
import { gameKey, mysteryBallot, treePage } from "../src/lib/award-tree.ts";

const results = Array.from({ length: 13 }, (_, i) => ({
  id: String(i), name: "게임 " + i, count: 13-i, image: "", slug: "", english: "",
}));
test("only voted games appear and an empty tree never displays a fabricated gift", () => {
  assert.deepEqual(treePage([], null, 0), { gifts: [], current: 0, pages: 1 });
  assert.equal(treePage(results, null, 2).gifts[0].id, "12");
  assert.equal(treePage(results.slice(0,6), "removed-game", 4).current, 0);
});
test("all pages keep my gift at the top, including when I change my vote", () => {
  const seen = [];
  for (let i = 0; i < 3; i++) {
    const { gifts, pages } = treePage(results, "12", i);
    assert.equal(pages, 3);
    assert.equal(gifts[0].id, "12");
    assert.ok(gifts.length <= 6);
    seen.push(...gifts.slice(1));
  }
  assert.deepEqual(seen, results.slice(0,12));
  assert.equal(treePage(results,"7",0).gifts[0].id, "7");
  assert.equal(results[0].id, "0");
});

test("mystery ballot keeps the owner's order and counts a trilogy once", () => {
  const first = { ...results[1], mystery: true, mysteryNo: 1 };
  const series = { ...results[2], mystery: true, mysteryNo: 23, groupId: "2", series: "운명의 세 여신" };
  const part = { ...series, id: "3", name: "스쿨드" };
  const ballot = mysteryBallot([part, results[0], series, first]);
  assert.deepEqual(ballot.map(g => g.id), ["1", "2"]);
  assert.equal(ballot[1].name, "운명의 세 여신");
  assert.match(ballot[1].english, /스쿨드/);
  assert.equal(part.name, "스쿨드");
});

test("Boardlife titles match shelf titles with different spacing and punctuation", () => {
  assert.equal(gameKey("테이크타임"), gameKey("테이크 타임"));
  assert.equal(gameKey("이세계를구할완벽한파티입니다만...?"), gameKey("이세계를 구할 완벽한 파티 입니다만?"));
  assert.equal(gameKey("아스토리아의 표징 ─명탐정 알피 최후의 사건─"), gameKey("아스토리아의 표징: 명탐정 알피 최후의 사건"));
});
