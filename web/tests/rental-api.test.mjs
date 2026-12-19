import assert from "node:assert/strict";
import { createRequire, registerHooks } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const state = { admin: false, database: null };
globalThis.__rentalApiCheck = state;
process.env.NEXT_PUBLIC_COLLECTION = "";

registerHooks({
  resolve(specifier, context, next) {
    if (["@/lib/supabase", "@/lib/azit-admin", "@/lib/games", "@/lib/notify"].includes(specifier)) {
      return { url: `rental-check:${specifier}`, shortCircuit: true };
    }
    if (specifier.startsWith("@/")) {
      return next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    }
    if (specifier === "next/server") return next(require.resolve(specifier), context);
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url === "rental-check:@/lib/games") {
      return { format: "module", source: "export const gamesBySlug = new Map([['tichu', {slug:'tichu',nameKr:'티츄'}]]);", shortCircuit: true };
    }
    if (url === "rental-check:@/lib/notify") {
      return { format: "module", source: "export async function notify(req) { globalThis.__rentalApiCheck.notices.push(req); return { delivered: [], failed: [] }; }", shortCircuit: true };
    }
    if (url === "rental-check:@/lib/supabase") {
      return { format: "module", source: "export function serverSupabase() { return globalThis.__rentalApiCheck.database; }", shortCircuit: true };
    }
    if (url === "rental-check:@/lib/azit-admin") {
      return { format: "module", source: "export async function isAzitAdmin() { return globalThis.__rentalApiCheck.admin; }", shortCircuit: true };
    }
    return next(url, context);
  },
});

const requestApi = await import("../src/app/api/requests/route.ts");
const publicApi = await import("../src/app/api/rentals/route.ts");
const adminApi = await import("../src/app/api/rentals/admin/route.ts");

const row = {
  id: "10000000-0000-4000-8000-000000000001",
  status: "approved",
  name: "비공개 신청자",
  contact: "010-0000-0000",
  created_at: "2026-12-18T00:00:00Z",
  payload: {
    gameSlug: "tichu",
    gameName: "티츄",
    pickupDate: "2099-01-01",
    returnDate: "2099-01-03",
    note: "비공개 메모",
  },
};

function database(error = null) {
  const selects = [];
  return {
    selects,
    from(table) {
      assert.equal(table, "requests");
      const query = {
        select(columns) { selects.push(columns); return this; },
        eq() { return this; },
        order() { return this; },
        limit() { return this; },
        then(resolve) { return Promise.resolve({ data: error ? null : [row], error }).then(resolve); },
      };
      return query;
    },
  };
}

test("public rental availability never selects or returns applicant details", async () => {
  state.database = database();
  const response = await publicApi.GET();
  assert.equal(response.status, 200);
  assert.equal(state.database.selects[0], "id, status, payload");
  const text = await response.text();
  assert.ok(text.includes("티츄"));
  for (const secret of [row.name, row.contact, row.payload.note]) assert.ok(!text.includes(secret));
});

test("private rental details require verified admin membership", async () => {
  state.database = database();
  state.admin = false;
  assert.equal((await adminApi.GET()).status, 403);
  state.admin = true;
  const response = await adminApi.GET();
  assert.equal(response.status, 200);
  const text = await response.text();
  assert.ok(text.includes(row.name));
  assert.ok(text.includes(row.contact));
  state.database = null;
  assert.equal((await publicApi.GET()).status, 503);
});

test("approval sets the blocking period for legacy requests and handles conflicts", async () => {
  state.admin = true;
  let written;
  let conflict = false;
  state.database = {
    from() {
      let change;
      return {
        select() { return this; }, eq() { return this; },
        update(fields) { written = change = fields; return this; },
        async maybeSingle() {
          if (change && conflict) return { error: { code: "23P01" } };
          return { data: { ...row, status: change?.status ?? "pending" }, error: null };
        },
      };
    },
  };
  const approve = () => adminApi.PATCH(new Request("https://club.test/api/rentals/admin", {
    method: "PATCH", headers: { origin: "https://club.test", "content-type": "application/json" },
    body: JSON.stringify({ id: row.id, status: "approved" }),
  }));
  assert.equal((await approve()).status, 200);
  assert.deepEqual(written, {
    status: "approved", rental_game_slug: "tichu", rental_start: "2099-01-01", rental_end: "2099-01-03",
  });
  conflict = true;
  assert.equal((await approve()).status, 409);
});

test("the rental form blocks overlapping dates including the return day before saving or notifying", async () => {
  const writes = [];
  state.notices = [];
  state.database = {
    from(table) {
      assert.equal(table, "requests");
      return {
        select() { return this; },
        eq(key, value) {
          assert.equal(value, { type: "rental", status: "approved", rental_game_slug: "tichu" }[key]);
          return this;
        },
        lte(key, end) { assert.equal(key, "rental_start"); this.end = end; return this; },
        gte(key, start) { assert.equal(key, "rental_end"); this.start = start; return this; },
        async limit() {
          const conflict = row.payload.pickupDate <= this.end && row.payload.returnDate >= this.start;
          return { data: conflict ? [{ id: row.id }] : [], error: null };
        },
        async insert(request) { writes.push(request); return { error: null }; },
      };
    },
  };
  const send = pickupDate => requestApi.POST(new Request("https://club.test/api/requests", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ type: "rental", gameSlug: "tichu", name: "테스트", contact: "테스트",
      pickupDate, returnDate: "2099-01-05" }),
  }));
  assert.equal((await send("2099-01-03")).status, 409);
  assert.equal(writes.length, 0);
  assert.equal(state.notices.length, 0);
  assert.equal((await send("2099-01-04")).status, 200);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].payload.gameSlug, "tichu");
  assert.equal(state.notices.length, 1);
});
