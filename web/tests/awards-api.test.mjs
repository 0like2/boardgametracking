import assert from "node:assert/strict";
import { createRequire, registerHooks } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
process.env.NODE_ENV = "development";
process.env.AWARDS_PREVIEW = "1";
globalThis.__awardsApiAdmin = false;

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "@/lib/supabase" || specifier === "@/lib/azit-admin" || specifier === "@/lib/award-candidates") {
      return { url: `awards-check:${specifier}`, shortCircuit: true };
    }
    if (specifier.startsWith("@/")) return next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context);
    if (specifier === "next/server") return next(require.resolve(specifier), context);
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url === "awards-check:@/lib/supabase") return { format: "module", source: "export function serverSupabase() { return globalThis.__awardsStorage ?? null; }", shortCircuit: true };
    if (url === "awards-check:@/lib/azit-admin") return { format: "module", source: "export async function isAzitAdmin() { return globalThis.__awardsApiAdmin; }", shortCircuit: true };
    if (url === "awards-check:@/lib/award-candidates") return { format: "module", source: `
      export const awardCandidates = [{ id: 'game-1', name:'티츄' }, { id:'game-2', name:'루트', english:'Root', source:'https://boardlife.co.kr/game/9450' }, { id:'case-1', name:'분가', mystery:true },
        { id:'series', name:'운명의 세 여신', mystery:true, groupId:'series' },
        { id:'part', name:'스쿨드', mystery:true, groupId:'series' }].map(g => ({english:"", ...g}));
      export const matchTitle = name => awardCandidates.find(g => g.name === name || g.english === name);
    `, shortCircuit: true };
    return next(url, context);
  },
});

const api = await import("../src/app/api/awards/route.ts");
const search = await import("../src/app/api/awards/search/route.ts");
const origin = "http://awards.test";
const cookieId = "10000000-0000-4000-8000-000000000001";
const cookie = `seoyamo_awards_voter=${cookieId}`;

test("Korean external search preserves local results, deduplicates and never fetches pasted links", async () => {
  const lookup = q => search.GET(new Request(origin + "/api/awards/search?q=" + encodeURIComponent(q)));
  const original = globalThis.fetch;
  const calls = [];
  try {
    globalThis.fetch = async url => {
      calls.push(url);
      return Response.json({ data: [{ id:"f5406bf8-e141-4ddc-a73f-eb951122ef88", name:"Root", slug:"root" }] });
    };
    for (const query of ["루트", "ㄹㅌ", "9450", "https://boardlife.co.kr/game/9450"]) {
      const result = await (await lookup(query)).json();
      assert.deepEqual(result.candidates.map(x => x.id), ["game-2"]);
    }
    assert.equal((await lookup("https://bad.test/game/9450")).status, 400);
    assert.deepEqual(calls, ["https://api.theboardgamedb.com/v1/search?q=Root&limit=8"]);
    globalThis.fetch = async () => new Response(null, {status:503});
    const fallback = await (await lookup("루트")).json();
    assert.equal(fallback.unavailable, true);
    assert.equal(fallback.candidates[0].name, "루트");
  } finally { globalThis.fetch = original; }
});

function request(body, extras = {}) {
  const { headers = {}, ...rest } = extras;
  return new Request(`${origin}/api/awards`, {
    method: "POST",
    headers: { "content-type": "application/json", origin, cookie, "x-forwarded-for": "awards-test", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
    ...rest,
  });
}

test("GET creates an httpOnly identity and returns the exact public contract", async () => {
  const response = await api.GET(new Request(`${origin}/api/awards`));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.match(response.headers.get("set-cookie") ?? "", /seoyamo_awards_voter=.*HttpOnly/i);
  const data = await response.json();
  assert.deepEqual(Object.keys(data).sort(), ["admin", "ballots", "messages", "nominees", "preview"]);
  assert.equal(data.preview, true);
  assert.equal(data.ballots.game.mine, null);
});

test("one cookie can change its vote without adding another vote", async () => {
  assert.equal((await api.POST(request({ action: "vote", gameId: "game-1" }))).status, 200);
  assert.equal((await api.POST(request({ action: "vote", gameId: "game-2" }))).status, 200);
  const data = await (await api.GET(new Request(`${origin}/api/awards`, { headers: { cookie } }))).json();
  assert.deepEqual(data.ballots.game.votes, { "game-2": 1 });
  assert.equal(data.ballots.game.mine, "game-2");
});

test("messages expose no voter identifier and invalid content is rejected", async () => {
  assert.equal((await api.POST(request({ action: "message", nickname: "참깨", body: "올해 가장 즐거웠어요", gameId: "game-2" }))).status, 200);
  for (const body of ["010-1234-5678", "https://example.com", "test@example.com"]) {
    assert.equal((await api.POST(request({ action: "message", nickname: "참깨", body }))).status, 400);
  }
  const data = await (await api.GET(new Request(`${origin}/api/awards`, { headers: { cookie } }))).json();
  assert.equal(data.messages.length, 1);
  assert.deepEqual(Object.keys(data.messages[0]).sort(), ["body", "createdAt", "gameId", "id", "nickname"]);
});

test("message posting is rate limited per client", async () => {
  assert.equal((await api.POST(request({ action: "message", nickname: "참깨", body: "두 번째 한마디" }))).status, 200);
  assert.equal((await api.POST(request({ action: "message", nickname: "참깨", body: "세 번째 한마디" }))).status, 200);
  assert.equal((await api.POST(request({ action: "message", nickname: "참깨", body: "네 번째 한마디" }))).status, 429);
});

test("hide is same-origin and admin-only", async () => {
  const data = await (await api.GET(new Request(`${origin}/api/awards`, { headers: { cookie } }))).json();
  const id = data.messages[0].id;
  assert.equal((await api.POST(request({ action: "hide", id }, { headers: { origin: "http://evil.test" } }))).status, 403);
  assert.equal((await api.POST(request({ action: "hide", id }))).status, 403);
  globalThis.__awardsApiAdmin = true;
  assert.equal((await api.POST(request({ action: "hide", id }))).status, 200);
  const hidden = await (await api.GET(new Request(`${origin}/api/awards`, { headers: { cookie } }))).json();
  assert.equal(hidden.messages.length, 0);
  assert.equal(hidden.admin, true);
});

test("POST requires JSON and an explicit same origin", async () => {
  assert.equal((await api.POST(new Request(`${origin}/api/awards`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }))).status, 403);
  assert.equal((await api.POST(request("{", {}))).status, 400);
  assert.equal((await api.POST(request({}, { headers: { "content-type": "text/plain" } }))).status, 415);
  assert.equal((await api.POST(request({ action: "message", nickname: "참깨", body: "가".repeat(3000) }))).status, 413);
});

test("preview is disabled outside explicit development mode and never falls back silently", async () => {
  process.env.AWARDS_PREVIEW = "0";
  const response = await api.GET(new Request(`${origin}/api/awards`, { headers: { cookie } }));
  assert.equal(response.status, 503);
  assert.ok((await response.json()).error);
  process.env.AWARDS_PREVIEW = "1";
});

test("the actual loopback host must match even when Next rewrites the request URL", async () => {
  const local = (origin) => new Request("http://localhost:3468/api/awards", {
    method: "POST", headers: { host: "127.0.0.1:3468", origin, "content-type": "application/json" },
    body: "{}",
  });
  assert.equal((await api.POST(local("http://127.0.0.1:3468"))).status, 400);
  assert.equal((await api.POST(local("http://localhost:3468"))).status, 403);
  assert.equal((await api.POST(local("http://127.0.0.1:7777"))).status, 403);
});

test("each ballot has a separate vote, changing one keeps the other two", async () => {
  const headers = { cookie: cookie.replace(/1$/, "2") };
  const vote = (category, gameId) => api.POST(request({action:"vote", category, gameId}, { headers }));
  for (const [category, game] of [["game","game-1"],["mystery","case-1"],["wish","game-1"],["wish","game-2"]]) {
    assert.equal((await vote(category, game)).status, 200);
  }
  assert.equal((await vote("mystery", "game-1")).status, 400);
  const response = await (await api.GET(new Request(origin, {headers}))).json();
  assert.equal(response.ballots.game.mine,"game-1");
  assert.equal(response.ballots.mystery.mine,"case-1");
  assert.deepEqual(response.ballots.wish, {votes:{"game-2":1}, mine:"game-2"});
  assert.ok(!JSON.stringify(response).includes(cookieId));
});

test("free nominations coalesce across visitors and cannot spoof a cover or introduce an arbitrary URL", async () => {
  const ids = [];
  for (const [i,title] of ["내년 한 판","내년한판!"].entries()) {
    const headers = {cookie:cookie.replace(/1$/, String(i + 3))};
    const response = await api.POST(request({action:"nominate", category:"wish", title, image:"https://evil.test", slug:"fake"}, { headers }));
    assert.equal(response.status, 200);
    ids.push((await response.json()).gameId);
  }
  assert.equal(ids[0],ids[1]);
  const data = await (await api.GET(new Request(origin))).json();
  assert.equal(data.ballots.wish.votes[ids[0]],2);
  assert.equal(data.nominees.find(n => n.id === ids[0]).image,"/club/dice.svg");
  assert.equal((await api.POST(request({action:"nominate", category:"mystery", title:"티츄"}))).status,400);
});

test("catalog lookup re-verifies a BGDB candidate on vote and never trusts client metadata", async () => {
  const uuid = "f5406bf8-e141-4ddc-a73f-eb951122ef88";
  const originalFetch = globalThis.fetch;
  const cover = "/v1/media/covers/" + "a".repeat(64) + "-w250.jpg";
  try {
    globalThis.fetch = async url => {
      assert.equal(url, "https://api.theboardgamedb.com/v1/games/" + uuid);
      return Response.json({data:{id:uuid,name:"Cascadia",slug:"cascadia",thumbnail:cover}});
    };
    const body = {action:"vote",category:"game",gameId:"bgdb-"+uuid, name:"fake", image:"https://evil.test"};
    assert.equal((await api.POST(request(body))).status, 200);
    const data = await (await api.GET(new Request(origin,{headers:{cookie}}))).json();
    assert.equal(data.ballots.game.mine,body.gameId);
    assert.equal(data.nominees.find(n=>n.id===body.gameId).image,"https://api.theboardgamedb.com"+cover);
    assert.ok(!JSON.stringify(data).includes("evil.test"));
    globalThis.fetch = async () => new Response(null,{status:404});
    assert.equal((await api.POST(request(body))).status,400);
  } finally { globalThis.fetch = originalFetch; }
});

test("production stores a vote by voter and category, and reads all categories without exposing voters", async () => {
  let written;
  process.env.AWARDS_PREVIEW = "0";
  globalThis.__awardsStorage = {
    from(table) {
      return {
        async upsert(value, options) { written = value; assert.equal(options.onConflict,"voter_id,category"); return {error:null}; },
        select() { return this; }, eq() { return this; }, order() { return this; },
        async range() { assert.equal(table,"award_votes");return {data:[written],count:1,error:null}; },
        async limit() { return {data:[],error:null}; },
      };
    },
  };
  try {
    assert.equal((await api.POST(request({action:"vote",category:"mystery",gameId:"case-1"}))).status,200);
    assert.equal(written.voter_id,cookieId);
    assert.equal(written.category,"mystery");
    const data = await (await api.GET(new Request(origin,{headers:{cookie}}))).json();
    assert.equal(data.ballots.mystery.mine,"case-1");
    assert.equal(data.ballots.game.mine,null);
    assert.ok(!JSON.stringify(data).includes(cookieId));
  } finally {
    process.env.AWARDS_PREVIEW = "1";
    delete globalThis.__awardsStorage;
  }
});

test("a story and its series share the mystery ballot but keep distinct game IDs", async () => {
  const headers = {cookie: "seoyamo_awards_voter=60000000-0000-4000-8000-000000000001"};
  for (const [category, gameId] of [["mystery", "series"], ["game", "part"]]) {
    const response = await api.POST(request({ action:"vote", category, gameId:"part" }, { headers }));
    assert.equal((await response.json()).gameId, gameId);
  }
});
