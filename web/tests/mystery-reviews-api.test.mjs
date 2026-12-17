import assert from "node:assert/strict";
import { createRequire, registerHooks } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const state = { admin: false, database: null };
globalThis.__mysteryReviewCheck = state;
process.env.NODE_ENV = "development";
process.env.SUPABASE_SERVICE_ROLE_KEY = "local-fixture";
process.env.AWARDS_PREVIEW = "1";

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "@/lib/supabase" || specifier === "@/lib/azit-admin" || specifier === "@/lib/games") {
      return { url: `mystery-review-check:${specifier}`, shortCircuit: true };
    }
    if (specifier.startsWith("@/")) {
      return next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    }
    if (specifier === "next/server") return next(require.resolve(specifier), context);
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url === "mystery-review-check:@/lib/supabase") {
      return { format: "module", source: "export function serverSupabase() { return globalThis.__mysteryReviewCheck.database; }", shortCircuit: true };
    }
    if (url === "mystery-review-check:@/lib/azit-admin") {
      return { format: "module", source: "export async function isAzitAdmin() { return globalThis.__mysteryReviewCheck.admin; }", shortCircuit: true };
    }
    if (url === "mystery-review-check:@/lib/games") {
      return { format: "module", source: "export const games = [{ id: 'mystery-1', gameType: '머더 미스터리' }, { id: 'strategy-1', gameType: '전략게임' }];", shortCircuit: true };
    }
    return next(url, context);
  },
});

const api = await import("../src/app/api/mystery-reviews/route.ts");
const local = "http://127.0.0.1:3468";

function post(body, origin = local) {
  return new Request(`${local}/api/mystery-reviews`, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

test("local author preview can add, edit, list, and remove a review", async () => {
  let response = await api.GET(new Request(`${local}/api/mystery-reviews`));
  let result = await response.json();
  assert.deepEqual(result, { reviews: [], admin: true, preview: true });

  assert.equal((await api.POST(post({ gameId: "mystery-1", rating: 4, body: "첫 리뷰" }))).status, 200);
  assert.equal((await api.POST(post({ gameId: "mystery-1", rating: 5, body: "고친 리뷰" }))).status, 200);
  result = await (await api.GET(new Request(`${local}/api/mystery-reviews`))).json();
  assert.equal(result.reviews.length, 1);
  assert.equal(result.reviews[0].rating, 5);
  assert.equal(result.reviews[0].body, "고친 리뷰");
  assert.ok(result.reviews[0].updatedAt);

  assert.equal((await api.POST(post({ gameId: "mystery-1", remove: true }))).status, 200);
  result = await (await api.GET(new Request(`${local}/api/mystery-reviews`))).json();
  assert.deepEqual(result.reviews, []);
});

test("preview rejects cross-origin, non-mystery, malformed, and oversized writes", async () => {
  assert.equal((await api.POST(post({ gameId: "mystery-1", rating: 5, body: "리뷰" }, "http://evil.test"))).status, 403);
  assert.equal((await api.POST(post({ gameId: "strategy-1", rating: 5, body: "리뷰" }))).status, 400);
  assert.equal((await api.POST(post({ gameId: "mystery-1", rating: 5, body: "" }))).status, 400);
  assert.equal((await api.POST(post("{"))).status, 400);
  const oversized = new Request(`${local}/api/mystery-reviews`, {
    method: "POST",
    headers: { origin: local, "content-type": "application/json" },
    body: JSON.stringify({ gameId: "mystery-1", rating: 5, body: "가".repeat(5000) }),
  });
  assert.equal((await api.POST(oversized)).status, 413);
});

test("non-preview writes require an authenticated admin and never fall back to memory", async () => {
  process.env.AWARDS_PREVIEW = "0";
  state.admin = false;
  assert.equal((await api.POST(post({ gameId: "mystery-1", rating: 5, body: "리뷰" }))).status, 403);
  assert.equal((await api.GET(new Request(`${local}/api/mystery-reviews`))).status, 503);
  state.admin = true;
  assert.equal((await api.POST(post({ gameId: "mystery-1", rating: 5, body: "리뷰" }))).status, 503);
  process.env.AWARDS_PREVIEW = "1";
});

test("production storage maps public rows and lets only an admin upsert or delete", async () => {
  process.env.AWARDS_PREVIEW = "0";
  const writes = [];
  const row = {
    game_id: "mystery-1",
    rating: 4,
    body: "스포일러 없는 공개 리뷰",
    updated_at: "2026-12-18T00:00:00.000Z",
  };
  state.database = {
    from(table) {
      assert.equal(table, "mystery_reviews");
      return {
        select() { return this; },
        order() { return this; },
        limit() { return Promise.resolve({ data: [row], error: null }); },
        upsert(value, options) {
          writes.push({ operation: "upsert", value, options });
          return Promise.resolve({ error: null });
        },
        delete() {
          return {
            eq(column, value) {
              writes.push({ operation: "delete", column, value });
              return Promise.resolve({ error: null });
            },
          };
        },
      };
    },
  };
  state.admin = false;
  const publicResult = await (await api.GET(new Request(`${local}/api/mystery-reviews`))).json();
  assert.deepEqual(publicResult, {
    reviews: [{ gameId: "mystery-1", rating: 4, body: row.body, updatedAt: row.updated_at }],
    admin: false,
    preview: false,
  });
  assert.equal((await api.POST(post({ gameId: "mystery-1", rating: 5, body: "수정" }))).status, 403);
  assert.equal(writes.length, 0);

  state.admin = true;
  assert.equal((await api.POST(post({ gameId: "mystery-1", rating: 5, body: "수정" }))).status, 200);
  assert.equal(writes[0].operation, "upsert");
  assert.equal(writes[0].value.game_id, "mystery-1");
  assert.equal(writes[0].value.rating, 5);
  assert.deepEqual(writes[0].options, { onConflict: "game_id" });
  assert.equal((await api.POST(post({ gameId: "mystery-1", remove: true }))).status, 200);
  assert.deepEqual(writes[1], { operation: "delete", column: "game_id", value: "mystery-1" });

  state.database = null;
  state.admin = false;
  process.env.AWARDS_PREVIEW = "1";
});
