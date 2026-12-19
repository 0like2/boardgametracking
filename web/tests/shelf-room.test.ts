import assert from "node:assert/strict";
import test from "node:test";
import type { Game } from "../src/lib/games.ts";
import { arrangeRoom, codes } from "../src/lib/shelf-room.ts";
import { rooms, spines } from "../src/lib/shelf-art.ts";
import { shelfCode, shelfLabel } from "../src/lib/shelf-order.ts";
import type { ShelfLocation } from "../src/lib/shelf.ts";

const games = ["a","b","c","d"].map(id => ({ id } as Game));
const spot = (gameId: string, slot: string, bookcase = "A", row = 1): ShelfLocation =>
  ({ gameId, slot, row, bookcase, isPublic: true });

test("the drawing has 16 physical zones and each clickable spine stays inside the illustration", () => {
  assert.equal(codes.length, 16);
  for (const code of codes) {
    const [rx, ry, rw, rh] = rooms[code];
    assert(spines[code].length);
    for (const [x,y,w,h] of spines[code]) {
      assert(x + w / 2 >= rx && x + w / 2 <= rx + rw && y + h / 2 >= ry && y + h / 2 <= ry + rh, code);
    }
  }
  const fridge = spot("a","","A",4);
  assert.equal(shelfCode(fridge), "AF");
  assert.equal(shelfLabel(fridge), "A 책장 · 냉장고 위");
  assert.equal(shelfCode(spot("a","","B",0)), "B0");
});

test("API absence leaves no title, unassigned and nonstandard cases stay off the drawing", () => {
  const locations = new Map([["b", spot("b","2번")], ["c", spot("c","","창고")]]);
  const { layout, count } = arrangeRoom(games, locations);
  assert.equal(count, 1);
  assert.equal(layout.get("A1")?.[0], undefined);
  assert.equal(layout.get("A1")?.[1]?.id, "b");
  locations.delete("b");
  assert.equal(arrangeRoom(games, locations).layout.size, 0);
});

test("new placements do not replace numbered slots, and changing floors moves a game exactly once", () => {
  const locations = new Map([["a",spot("a","왼쪽")],["b",spot("b","1번")],["c",spot("c","1번")]]);
  assert.deepEqual(arrangeRoom(games, locations).layout.get("A1")?.map(g=>g?.id),["b","a","c"]);
  locations.set("a",spot("a","","C",1));
  const { layout, count } = arrangeRoom(games, locations);
  assert.equal(count,3);
  assert.equal(layout.get("C1")?.[0]?.id,"a");
  assert.deepEqual(layout.get("A1")?.map(g=>g?.id),["b","c"]);
});
