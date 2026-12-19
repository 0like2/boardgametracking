import { NextResponse } from "next/server";

import { isAzitAdmin } from "@/lib/azit-admin";
import { games } from "@/lib/games";
import { sameOrigin } from "@/lib/origin";
import { parseShelfAction, type ShelfLocation } from "@/lib/shelf";
import { SOCIAL } from "@/lib/site";
import { serverSupabase } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GAME_IDS = new Set(games.map(game => game.id));
const MAX_BODY_BYTES = 2 * 1024;

type Row = { game_id: string; bookcase: string; shelf_row: number; slot: string; is_public: boolean };

export async function GET() {
  if (!SOCIAL) return new NextResponse(null, { status: 404 });
  const admin = await isAzitAdmin();
  const supabase = serverSupabase();
  if (!supabase) return unavailable();
  let query = supabase.from("game_shelf_locations").select("game_id, bookcase, shelf_row, slot, is_public");
  if (!admin) query = query.eq("is_public", true);
  const { data, error } = await query.order("bookcase").order("shelf_row").order("slot").limit(500);
  if (error || data?.length === 500) {
    console.error("[shelf] read failed:", error?.code ?? "limit");
    return unavailable();
  }
  const locations = ((data ?? []) as Row[]).filter(row => GAME_IDS.has(row.game_id) && (admin || row.is_public)).map(toLocation);
  return NextResponse.json({ admin, locations }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!SOCIAL) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "허용되지 않은 요청입니다." }, { status: 403 });
  if (!(await isAzitAdmin())) return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return NextResponse.json({ error: "JSON 형식으로 요청해주세요." }, { status: 415 });
  }
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "책장 위치 내용이 너무 깁니다." }, { status: 413 });
  }
  let body: unknown;
  try {
    const raw = await readBody(request);
    if (raw === null) return NextResponse.json({ error: "책장 위치 내용이 너무 깁니다." }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  const parsed = parseShelfAction(body, GAME_IDS);
  if (!parsed.value) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const supabase = serverSupabase();
  if (!supabase) return unavailable();
  const action = parsed.value;
  const result = "remove" in action
    ? await supabase.from("game_shelf_locations").delete().eq("game_id", action.gameId)
    : await supabase.from("game_shelf_locations").upsert({
        game_id: action.gameId,
        bookcase: action.bookcase,
        shelf_row: action.row,
        slot: action.slot,
        is_public: action.isPublic,
        updated_at: new Date().toISOString(),
      }, { onConflict: "game_id" });
  if (result.error) {
    console.error("[shelf] write failed:", result.error.code ?? "unknown");
    return unavailable();
  }
  return NextResponse.json({ ok: true });
}

function toLocation(row: Row): ShelfLocation {
  return { gameId: row.game_id, bookcase: row.bookcase, row: row.shelf_row, slot: row.slot, isPublic: row.is_public };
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
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    result += decoder.decode(value, { stream: true });
  }
}

function unavailable() {
  return NextResponse.json(
    { error: "책장 위치를 처리할 수 없습니다. 잠시 후 다시 시도해주세요." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
