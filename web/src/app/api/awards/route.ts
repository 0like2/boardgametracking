import { createHash, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

import { isAzitAdmin } from "@/lib/azit-admin";
import { awardsPreviewEnabled, parseAwardAction, previewAwards, tally, validUuid, type AwardMessage, type VoteRow } from "@/lib/awards";
import { awardCandidates, matchTitle } from "@/lib/award-candidates";
import { gameKey, type Candidate } from "@/lib/award-tree";
import { getBGDB } from "@/lib/bgdb";
import { sameOrigin } from "@/lib/origin";
import { SOCIAL } from "@/lib/site";
import { serverSupabase } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOKIE = "seoyamo_awards_voter";
const catalog = new Map(awardCandidates.map(g => [g.id, g]));
const GAME_IDS = new Set(catalog.keys());
const MESSAGE_LIMIT = 3;
const MESSAGE_WINDOW = 60 * 60 * 1000;
const hits = new Map<string, number[]>();

export async function GET(request: Request) {
  if (!SOCIAL) return new NextResponse(null, { status: 404 });
  const voterId = voter(request);
  const admin = await isAzitAdmin();
  const preview = awardsPreviewEnabled();
  let rows: Iterable<VoteRow>;
  let messages: AwardMessage[] = [];

  if (preview) {
    const state = previewAwards();
    rows = state.votes.values();
    messages = [...state.messages.values()]
      .filter((message) => !message.hidden)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 100)
      .map(({ id, nickname, body, gameId, createdAt }) => ({ id, nickname, body, gameId, createdAt }));
  } else {
    const supabase = serverSupabase();
    if (!supabase) return unavailable();
    const [{ data: voteRows, count, error: voteError }, { data: messageRows, error: messageError }] = await Promise.all([
      supabase.from("award_votes").select("game_id, voter_id, category, nominee", { count: "exact" }).range(0, 9999),
      supabase.from("award_messages").select("id, nickname, body, game_id, created_at").eq("hidden", false).order("created_at", { ascending: false }).limit(100),
    ]);
    if (voteError || messageError || voteRows?.length !== count) {
      console.error("[awards] read failed:", voteError?.code ?? messageError?.code ?? "limit");
      return unavailable();
    }
    rows = (voteRows ?? []) as VoteRow[];
    messages = (messageRows ?? []).map((row) => ({
      id: row.id, nickname: row.nickname, body: row.body, gameId: row.game_id, createdAt: row.created_at,
    }));
  }

  return withCookie(NextResponse.json(
    { ...tally(rows, voterId), messages, admin, preview },
    { headers: { "Cache-Control": "no-store" } },
  ), request, voterId);
}

export async function POST(request: Request) {
  if (!SOCIAL) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "허용되지 않은 요청입니다." }, { status: 403 });
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return NextResponse.json({ error: "JSON 형식으로 요청해주세요." }, { status: 415 });
  }
  if (Number(request.headers.get("content-length") ?? 0) > 2048) return NextResponse.json({ error: "요청 내용이 너무 깁니다." }, { status: 413 });
  let body: unknown;
  try {
    const raw = await readBody(request);
    if (raw === null) return NextResponse.json({ error: "요청 내용이 너무 깁니다." }, { status: 413 });
    body = JSON.parse(raw);
  } catch { return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 }); }
  const parsed = parseAwardAction(body, GAME_IDS);
  if (!parsed.value) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const action = parsed.value;
  const voterId = voter(request);
  const preview = awardsPreviewEnabled();

  if (action.action === "hide") {
    if (!(await isAzitAdmin())) return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
    if (preview) {
      const message = previewAwards().messages.get(action.id);
      if (!message) return NextResponse.json({ error: "글을 찾을 수 없습니다." }, { status: 404 });
      message.hidden = true;
    } else {
      const supabase = serverSupabase();
      if (!supabase) return unavailable();
      const { data, error } = await supabase.from("award_messages").update({ hidden: true }).eq("id", action.id).select("id").maybeSingle();
      if (error) return writeFailed(error, "hide");
      if (!data) return NextResponse.json({ error: "글을 찾을 수 없습니다." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  }

  if (action.action === "vote" || action.action === "nominate") {
    const extra = action.action === "nominate" || !catalog.has(action.gameId);
    if (extra && limited("nomination:" + clientIp(request), 15)) {
      return NextResponse.json({ error: "새 후보 등록이 잦아요. 잠시 후 다시 시도해주세요." }, { status: 429 });
    }
    let candidate: Candidate | undefined;
    if (action.action === "nominate") {
      candidate = matchTitle(action.title) ?? {
        id: "title-" + createHash("sha256").update(gameKey(action.title)).digest("hex").slice(0, 24),
        name: action.title, english: "", slug: "", image: "/club/dice.svg",
      };
    } else {
      candidate = catalog.get(action.gameId);
      if (!candidate) {
        // Only the provider may supply an external image, name or link.
        try {
          const found = await getBGDB(action.gameId);
          if (found && found.id === action.gameId) candidate = matchTitle(found.name) ?? found;
        } catch {
          return NextResponse.json({ error: "외부 후보를 확인하지 못했어요. 다시 시도하거나 제목을 직접 적어주세요." }, { status: 503 });
        }
      }
    }
    if (action.category === "mystery" && candidate?.groupId) candidate = catalog.get(candidate.groupId);
    if (!candidate || (action.category === "mystery" && catalog.has(candidate.id) && !candidate.mystery)) {
      return NextResponse.json({ error: "이 부문에 맞는 게임을 선택해주세요." }, { status: 400 });
    }
    const row: VoteRow = {
      voter_id: voterId, category: action.category, game_id: candidate.id,
      nominee: catalog.has(candidate.id) ? null : candidate,
    };
    if (preview) {
      previewAwards().votes.set(`${voterId}:${action.category}`, row);
    } else {
      const supabase = serverSupabase();
      if (!supabase) return unavailable();
      const { error } = await supabase.from("award_votes").upsert({
        ...row, updated_at: new Date().toISOString(),
      }, { onConflict: "voter_id,category" });
      if (error) return writeFailed(error, "vote");
    }
    return withCookie(NextResponse.json({ ok: true, gameId: candidate.id }), request, voterId);
  }

  if (limited("message:" + clientIp(request), MESSAGE_LIMIT)) {
    return NextResponse.json({ error: "한마디는 잠시 후 다시 남겨주세요." }, { status: 429 });
  }
  if (preview) {
    const state = previewAwards();
    const previous = [...state.messages.values()].find((message) => message.voterId === voterId);
    const id = previous?.id ?? randomUUID();
    state.messages.set(id, { id, voterId, nickname: action.nickname, body: action.body, gameId: action.gameId, createdAt: new Date().toISOString(), hidden: previous?.hidden ?? false });
  } else {
    const supabase = serverSupabase();
    if (!supabase) return unavailable();
    const result = await supabase.from("award_messages").upsert({ voter_id: voterId, nickname: action.nickname, body: action.body, game_id: action.gameId }, { onConflict: "voter_id" });
    if (result.error) return writeFailed(result.error, action.action);
  }
  return withCookie(NextResponse.json({ ok: true }), request, voterId);
}

function voter(request: Request): string {
  const raw = request.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  return validUuid(raw) ? raw : randomUUID();
}

function withCookie(response: NextResponse, request: Request, voterId: string) {
  if (!request.headers.get("cookie")?.includes(`${COOKIE}=${voterId}`)) {
    response.cookies.set(COOKIE, voterId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 31_536_000 });
  }
  return response;
}

function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}

async function readBody(request: Request): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let result = "";
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) return result + decoder.decode();
    size += value.byteLength;
    if (size > 2048) {
      await reader.cancel();
      return null;
    }
    result += decoder.decode(value, { stream: true });
  }
}

// shortcut: per-instance rate limits reset on cold starts, move to shared storage if abuse becomes measurable.
function limited(ip: string, max: number): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < MESSAGE_WINDOW);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > max;
}

function writeFailed(error: { code?: string }, operation: string) {
  console.error(`[awards] ${operation} failed:`, error.code ?? "unknown");
  return unavailable();
}

function unavailable() {
  return NextResponse.json({ error: "투표 정보를 처리할 수 없습니다. 잠시 후 다시 시도해주세요." }, { status: 503, headers: { "Cache-Control": "no-store" } });
}
