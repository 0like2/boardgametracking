import assert from "node:assert/strict";
import { createRequire, registerHooks } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const state = { admin: false, database: null };
globalThis.__shelfCheck = state;

registerHooks({
  resolve(specifier, context, next) {
    if (["@/lib/supabase", "@/lib/azit-admin", "@/lib/games", "@/lib/site"].includes(specifier)) {
      return { url: `shelf-check:${specifier}`, shortCircuit: true };
    }
    if (specifier.startsWith("@/")) return next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    if (specifier === "next/server") return next(require.resolve(specifier), context);
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url === "shelf-check:@/lib/supabase") return { format: "module", source: "export function serverSupabase() { return globalThis.__shelfCheck.database; }", shortCircuit: true };
    if (url === "shelf-check:@/lib/azit-admin") return { format: "module", source: "export async function isAzitAdmin() { return globalThis.__shelfCheck.admin; }", shortCircuit: true };
    if (url === "shelf-check:@/lib/games") return { format: "module", source: "export const games = [{ id: 'game-1' }, { id: 'game-2' }];", shortCircuit: true };
    if (url === "shelf-check:@/lib/site") return { format: "module", source: "export const SOCIAL = true;", shortCircuit: true };
    return next(url, context);
  },
});

const api = await import("../src/app/api/shelf/route.ts");
const origin = "http://shelf.test";

function post(body, sentOrigin = origin) {
  return new Request(`${origin}/api/shelf`, {
    method: "POST",
    headers: { origin: sentOrigin, "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function database(rows, writes = []) {
  return {
    from(table) {
      assert.equal(table, "game_shelf_locations");
      return {
        select() {
          const query = {
            visible: rows,
            eq(column, value) {
              assert.equal(column, "is_public");
              assert.equal(value, true);
              this.visible = rows.filter(row => row.is_public);
              return this;
            },
            order() { return this; },
            limit() { return Promise.resolve({ data: this.visible, error: null }); },
          };
          return query;
        },
        upsert(value, options) { writes.push({ operation: "upsert", value, options }); return Promise.resolve({ error: null }); },
        delete() {
          return { eq(column, value) { writes.push({ operation: "delete", column, value }); return Promise.resolve({ error: null }); } };
        },
      };
    },
  };
}

const rows = [
  { game_id: "sold", bookcase: "A", shelf_row: 3, slot: "", is_public: true },
  { game_id: "game-1", bookcase: "A", shelf_row: 2, slot: "왼쪽", is_public: true },
  { game_id: "game-2", bookcase: "비밀", shelf_row: 1, slot: "", is_public: false },
];

test("public GET returns public locations only and never leaks private ordering data", async () => {
  state.admin = false;
  state.database = database(rows);
  const response = await api.GET();
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), {
    admin: false,
    locations: [{ gameId: "game-1", bookcase: "A", row: 2, slot: "왼쪽", isPublic: true }],
  });
});

test("admin GET returns all locations", async () => {
  state.admin = true;
  state.database = database(rows);
  const result = await (await api.GET()).json();
  assert.equal(result.admin, true);
  assert.equal(result.locations.length, 2);
});

test("POST is same-origin, admin-only, validated and maps upsert and delete", async () => {
  const writes = [];
  state.database = database(rows, writes);
  state.admin = false;
  assert.equal((await api.POST(post({ gameId: "game-1", bookcase: "A", row: 2, slot: "", isPublic: true }))).status, 403);
  state.admin = true;
  assert.equal((await api.POST(post({ gameId: "game-1", remove: true }, "http://evil.test"))).status, 403);
  assert.equal((await api.POST(post({ gameId: "other", bookcase: "A", row: 2, slot: "", isPublic: true }))).status, 400);
  assert.equal((await api.POST(post({ gameId: "game-1", bookcase: "A", row: 2, slot: "왼쪽", isPublic: true }))).status, 200);
  assert.equal((await api.POST(post({ gameId: "game-1", remove: true }))).status, 200);
  assert.equal(writes[0].operation, "upsert");
  assert.deepEqual(writes[0].value, {
    game_id: "game-1", bookcase: "A", shelf_row: 2, slot: "왼쪽", is_public: true,
    updated_at: writes[0].value.updated_at,
  });
  assert.ok(!Number.isNaN(Date.parse(writes[0].value.updated_at)));
  assert.deepEqual(writes[0].options, { onConflict: "game_id" });
  assert.deepEqual(writes[1], { operation: "delete", column: "game_id", value: "game-1" });
});

test("storage failure and malformed requests fail closed", async () => {
  state.admin = false;
  state.database = null;
  assert.equal((await api.GET()).status, 503);
  state.admin = true;
  assert.equal((await api.POST(post("{"))).status, 400);
  const oversized = new Request(`${origin}/api/shelf`, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ gameId: "game-1", bookcase: "A", row: 1, slot: "가".repeat(3000), isPublic: true }),
  });
  assert.equal((await api.POST(oversized)).status, 413);
  assert.equal((await api.POST(post({ gameId: "game-1", bookcase: "A", row: 1, slot: "", isPublic: true }))).status, 503);
});
