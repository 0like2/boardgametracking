import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { mysteryBallot, type Candidate } from "../src/lib/award-tree.ts";
import { gameSearch } from "../src/lib/game-search.ts";

type Row = { nameKr: string; nameEn: string; boardlifeUrl: string; id: string; mysteryGroupId?: string; mysterySeries?: string };
const games: Row[] = JSON.parse(readFileSync(new URL("../data/games.json", import.meta.url), "utf8"));
const titles = (query: string) => {
  const search = gameSearch(query);
  return games.filter(g => search.matches(g.nameKr, g.nameEn, g.boardlifeUrl)).map(g => g.nameKr);
};

test("all owned titles and their actual Boardlife IDs can be found without changing inventory IDs", () => {
  for (const g of games) {
    assert.ok(titles(g.nameKr).includes(g.nameKr));
    if (!g.boardlifeUrl) continue;
    assert.deepEqual(titles(g.boardlifeUrl), [g.nameKr]);
    assert.ok(titles(g.boardlifeUrl.split("/").at(-1)!).includes(g.nameKr));
  }
  assert.deepEqual(titles("https://www.boardlife.co.kr/game/22566?from=share#info"), ["그린우드"]);
  assert.equal(gameSearch("#22566").href, "https://boardlife.co.kr/game/22566");
  assert.ok(titles("7").includes("플립 7 매운맛 추가!"));
});

test("search handles initials, separated terms, aliases and designers", () => {
  for (const q of ["테이크타임", "Take TIME!", "ㅌㅇㅋㅌㅇ", "21360"]) assert.deepEqual(titles(q), ["테이크 타임"]);
  assert.deepEqual(titles("ㄱㄹㅇㄷ"), ["그린우드"]);
  assert.deepEqual(titles("외교 긍신"), ["궁신 확장: 충신과 외교관"]);
  assert.deepEqual(titles("아르낙 빅박스"), ["아르낙의 잊혀진 유적: 모험의 궤"]);
  assert.deepEqual(titles("광기의 저택 뱀이 서린 길"), ["광기의 저택 (2판): 뱀이 서린 길"]);
  assert.equal(gameSearch("Rosenberg").matches("게임", "", "", ["Uwe Rosenberg"]), true);
  assert.equal(titles("").length, games.length);
});

test("only an explicit Boardlife detail URL is deep-linked; other titles stay encoded", () => {
  const title = "정령섬 찢긴 땅 & +? #game";
  const url = new URL(gameSearch(title).href!);
  assert.equal(url.origin + url.pathname, "https://boardlife.co.kr/search.php");
  assert.deepEqual([...url.searchParams], [["query", title], ["page", "game"]]);
  for (const raw of ["", "???", "https://boardlife.co.kr.evil.test/game/21360", "https://bad.test/", "a@example.org", "010-1234-5678"]) {
    assert.equal(gameSearch(raw).href, null);
  }
  assert.equal(gameSearch("https://boardlife.co.kr/game/21360?token=abc").href, "https://boardlife.co.kr/game/21360");
});

test("each part's URL or English title finds the one grouped mystery candidate", () => {
  const candidates: Candidate[] = games.filter(g => g.mysterySeries).map(g => ({
    id: g.id, name: g.nameKr, english: g.nameEn, mystery: true, groupId: g.mysteryGroupId,
    series: g.mysterySeries, source: g.boardlifeUrl, slug: "", image: "",
  }));
  const list = mysteryBallot(candidates);
  for (const q of ["우르드", "Norns: Sculd", "20297", "https://boardlife.co.kr/game/20296"]) {
    assert.deepEqual(list.filter(gameSearch(q).candidate).map(g => g.name), ["운명의 세 여신"]);
  }
});
