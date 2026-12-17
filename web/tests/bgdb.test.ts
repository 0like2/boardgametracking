import assert from "node:assert/strict";
import test, { afterEach } from "node:test";

import { getBGDB, searchBGDB } from "../src/lib/bgdb.ts";

const originalFetch = globalThis.fetch;
const uuid = "f5406bf8-e141-4ddc-a73f-eb951122ef88";

afterEach(() => { globalThis.fetch = originalFetch; });

test("search uses a Korean alias and maps only validated games and covers", async () => {
  let requested = "";
  globalThis.fetch = async (input) => {
    requested = String(input);
    return Response.json({ data: [
      { id: uuid, slug: "cascadia", name: "Cascadia", originalName: null, yearPublished: 2021,
        thumbnail: "/v1/media/covers/094e2b068d456c2cd663d6419bc108ae8a501a2f561dc6091b93f943de16f936-w250.jpg", imageAcceptable: true },
      { id: "bad", slug: "forged", name: "Forged", thumbnail: "https://evil.test/cover.jpg" },
    ] });
  };
  const games = await searchBGDB(" 카스카디아 ");
  assert.match(requested, /q=Cascadia&limit=8$/);
  assert.deepEqual(games, [{
    id: `bgdb-${uuid}`, name: "Cascadia", english: "", slug: "",
    image: "https://api.theboardgamedb.com/v1/media/covers/094e2b068d456c2cd663d6419bc108ae8a501a2f561dc6091b93f943de16f936-w250.jpg",
    source: "https://theboardgamedb.com/game/cascadia", year: 2021,
  }]);
  assert.deepEqual(await searchBGDB("a"), []);
});

test("detail lookup accepts only a prefixed UUID and uses a safe placeholder", async () => {
  let calls = 0;
  globalThis.fetch = async (input) => {
    calls += 1;
    assert.equal(String(input), `https://api.theboardgamedb.com/v1/games/${uuid}`);
    return Response.json({ data: {
      id: uuid, slug: "cascadia", name: "Cascadia", originalName: "Cascadia",
      thumbnail: "/v1/media/games/untrusted.jpg", imageAcceptable: true,
    } });
  };
  assert.equal(await getBGDB(uuid), null);
  assert.equal(await getBGDB("bgdb-NOT-A-UUID"), null);
  assert.equal(calls, 0);
  assert.equal((await getBGDB(`bgdb-${uuid}`))?.image, "/club/dice.svg");
  assert.equal(calls, 1);
});

test("404 is absent while provider failures and malformed JSON fail closed", async () => {
  globalThis.fetch = async () => new Response(null, { status: 404 });
  assert.equal(await getBGDB(`bgdb-${uuid}`), null);

  globalThis.fetch = async () => new Response("unavailable", { status: 503 });
  await assert.rejects(searchBGDB("Cascadia"), /503/);

  globalThis.fetch = async () => new Response("not json", { status: 200 });
  await assert.rejects(getBGDB(`bgdb-${uuid}`), /invalid JSON/);
});
