// Run with Node 24+: node --experimental-strip-types --test tests/catalog-api.test.mjs
// Exercises the real route and storage with in-process auth/database stubs, never live services.
import assert from "node:assert/strict";
import { createRequire, registerHooks } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const nextServerPath = require.resolve("next/server");
const state = { admin: true, database: null };
globalThis.__catalogApiCheck = state;
process.env.NEXT_PUBLIC_COLLECTION = "";

registerHooks({
  resolve(specifier, context, next) {
    if (["@/lib/azit-admin", "@/lib/games", "@/lib/supabase"].includes(specifier)) {
      return { url: `catalog-check:${specifier}`, shortCircuit: true };
    }
    if (specifier.startsWith("@/")) return next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    if (specifier === "next/server") return next(nextServerPath, context);
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url === "catalog-check:@/lib/azit-admin") return {
      format: "module", source: "export async function isAzitAdmin() { return globalThis.__catalogApiCheck.admin; }", shortCircuit: true,
    };
    if (url === "catalog-check:@/lib/supabase") return {
      format: "module", source: "export function serverSupabase() { return globalThis.__catalogApiCheck.database; }", shortCircuit: true,
    };
    if (url === "catalog-check:@/lib/games") return {
      format: "module",
      source: `
        const game = (id, nameKr, slug) => ({ id, nameKr, slug, bggId: null, nameEn: "", summary: "", description: "", baseGame: null, year: null, batch: "", minPlayers: 1, maxPlayers: 4, bestPlayers: [], recPlayers: [], rank: null, minTime: null, maxTime: null, minAge: null, weight: null, rating: null, gameType: "", categories: [], mechanics: [], designers: [], languageDependence: null, imageUrl: "known.jpg", boardlifeUrl: "https://boardlife.co.kr/game/" + id, boardlifeFiles: [], materials: [{ kind: "룰북", label: "규칙", file: "/rule.pdf", size: 1 }] });
        export const games = [game("11658", "버건디의 성", "the-castles-of-burgundy")];
        export const allKnownGames = [...games, game("421", "버건디의 성 구판", "the-castles-of-burgundy")];
      `,
      shortCircuit: true,
    };
    return next(url, context);
  },
});

const api = await import("../src/app/api/catalog/import/route.ts");
const store = await import("../src/lib/catalog-store.ts");

function database({ error = null, nullData = false, throwOnQuery = false } = {}) {
  const rows = [];
  const writes = [];
  return {
    rows, writes,
    from(table) {
      assert.equal(table, "catalog_games");
      let operation = "read";
      let inserted = [];
      return {
        select(columns) {
          assert.ok(["game_id", "game_id, game, imported_at"].includes(columns));
          return this;
        },
        order(column, options) {
          assert.ok(["imported_at", "game_id"].includes(column));
          assert.deepEqual(options, { ascending: true });
          return this;
        },
        range(from, to) {
          assert.equal(from, 0);
          assert.equal(to, 999);
          return this;
        },
        upsert(values, options) {
          operation = "write";
          assert.deepEqual(options, { onConflict: "game_id", ignoreDuplicates: true });
          writes.push(...values);
          inserted = values.filter((value) => !rows.some((row) => row.game_id === value.game_id));
          rows.push(...inserted.map((value) => ({ ...value, imported_at: value.game.addedAt })));
          return this;
        },
        then(resolve, reject) {
          if (throwOnQuery) return Promise.reject(new Error("network failure")).then(resolve, reject);
          const data = operation === "write" ? inserted.map(({ game_id }) => ({ game_id })) : rows;
          return Promise.resolve({ data: error || nullData ? null : data, error }).then(resolve, reject);
        },
      };
    },
  };
}

function post(body, overrides = {}) {
  return new Request("http://catalog.test/api/catalog/import", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://catalog.test" },
    body: JSON.stringify(body),
    ...overrides,
  });
}

test("admin import canonicalizes known games, creates safe unknowns, and counts duplicates", async () => {
  state.admin = true;
  state.database = database();
  const response = await api.POST(post({ games: [
    { id: "11658", nameKr: "조작된 기존 이름" },
    { id: "421", nameKr: "조작된 알려진 이름" },
    { id: "3", nameKr: " 새 게임 " },
    { id: "3", nameKr: "중복" },
  ] }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { added: 2, duplicates: 1 });
  assert.equal(state.database.writes.length, 2);
  assert.equal(state.database.writes[0].game.nameKr, "버건디의 성 구판");
  assert.equal(state.database.writes[0].game.materials.length, 1);
  assert.equal(state.database.writes[0].game.slug, "boardlife-421");
  assert.equal(state.database.writes[1].game.nameKr, "새 게임");
  assert.equal(state.database.writes[1].game.imageUrl, "");
  assert.equal(state.database.writes[1].game.slug, "boardlife-3");

  const again = await api.POST(post({ games: [{ id: "421", nameKr: "버건디의 성 구판" }] }));
  assert.deepEqual(await again.json(), { added: 0, duplicates: 1 });
  const loaded = await store.loadCatalog();
  assert.equal(loaded.error, null);
  assert.deepEqual(loaded.games.map(({ id }) => id), ["11658", "421", "3"]);
  assert.equal(loaded.games.find(({ id }) => id === "11658")?.slug, "the-castles-of-burgundy");
  assert.equal(loaded.games.find(({ id }) => id === "421")?.slug, "boardlife-421");
});

test("auth, same-origin, JSON, size, and candidate validation run before storage", async () => {
  state.database = database();
  state.admin = false;
  assert.equal((await api.POST(post({ games: [] }))).status, 403);
  state.admin = true;
  assert.equal((await api.POST(post({ games: [] }, { headers: { "content-type": "application/json" } }))).status, 403);
  assert.equal((await api.POST(post({ games: [] }, { headers: { "content-type": "application/json", origin: "http://evil.test" } }))).status, 403);
  assert.equal((await api.POST(post({ games: [] }, { headers: { "content-type": "text/plain", origin: "http://catalog.test" } }))).status, 415);
  assert.equal((await api.POST(post({ games: [] }))).status, 400);
  assert.equal((await api.POST(post({ games: [{ id: "x", nameKr: "게임" }] }))).status, 400);
  assert.equal((await api.POST(post({ games: [], unexpected: true }))).status, 400);
  assert.equal((await api.POST(post({ games: [{ id: "2", nameKr: "x".repeat(140_000) }] }))).status, 413);
  assert.equal(state.database.writes.length, 0);
});

test("storage failures are honest and never report a successful import", async () => {
  state.admin = true;
  state.database = null;
  assert.equal((await api.POST(post({ games: [{ id: "4", nameKr: "게임" }] }))).status, 503);
  state.database = database({ error: { code: "missing_table" } });
  const response = await api.POST(post({ games: [{ id: "4", nameKr: "게임" }] }));
  assert.equal(response.status, 503);
  assert.deepEqual((await store.loadCatalog()).games.map(({ id }) => id), ["11658"]);
  assert.match((await store.loadCatalog()).error ?? "", /불러오지 못/);

  state.database = database({ nullData: true });
  assert.equal((await api.POST(post({ games: [{ id: "4", nameKr: "게임" }] }))).status, 503);
  assert.match((await store.loadCatalog()).error ?? "", /불러오지 못/);

  state.database = database({ throwOnQuery: true });
  assert.equal((await api.POST(post({ games: [{ id: "4", nameKr: "게임" }] }))).status, 503);
  assert.match((await store.loadCatalog()).error ?? "", /불러오지 못/);

  state.database = database();
  state.database.rows.push({ game_id: "5", game: { id: "5", nameKr: "깨진\n게임" }, imported_at: new Date().toISOString() });
  const corrupted = await store.loadCatalog();
  assert.deepEqual(corrupted.games.map(({ id }) => id), ["11658"]);
  assert.match(corrupted.error ?? "", /일부/);
});
