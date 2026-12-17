import { NextResponse } from "next/server";

import { isAzitAdmin } from "@/lib/azit-admin";
import { games } from "@/lib/games";
import {
  mysteryReviewsPreviewEnabled,
  parseMysteryReviewAction,
  previewMysteryReviews,
  type MysteryReview,
} from "@/lib/mystery-reviews";
import { sameOrigin } from "@/lib/origin";
import { SOCIAL } from "@/lib/site";
import { serverSupabase } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GAME_IDS = new Set(
  games.filter((game) => game.gameType === "머더 미스터리").map((game) => game.id),
);
const MAX_BODY_BYTES = 4 * 1024;

type Row = {
  game_id: string;
  rating: number;
  body: string;
  updated_at: string;
};

export async function GET(request: Request) {
  if (!SOCIAL) return new NextResponse(null, { status: 404 });
  const preview = mysteryReviewsPreviewEnabled(request);
  const admin = preview || (await isAzitAdmin());
  let reviews: MysteryReview[];

  if (preview) {
    reviews = [...previewMysteryReviews(request).values()].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );
  } else {
    const supabase = serverSupabase();
    if (!supabase) return unavailable();
    const { data, error } = await supabase
      .from("mystery_reviews")
      .select("game_id, rating, body, updated_at")
      .order("updated_at", { ascending: false })
      .limit(100);
    if (error) {
      console.error("[mystery-reviews] read failed:", error.code ?? "unknown");
      return unavailable();
    }
    reviews = ((data ?? []) as Row[]).map(toReview);
  }

  return NextResponse.json(
    { reviews, admin, preview },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  if (!SOCIAL) return new NextResponse(null, { status: 404 });
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "허용되지 않은 요청입니다." }, { status: 403 });
  }
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return NextResponse.json({ error: "JSON 형식으로 요청해주세요." }, { status: 415 });
  }
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "리뷰 내용이 너무 깁니다." }, { status: 413 });
  }
  let body: unknown;
  try {
    const raw = await readBody(request);
    if (raw === null) {
      return NextResponse.json({ error: "리뷰 내용이 너무 깁니다." }, { status: 413 });
    }
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  const parsed = parseMysteryReviewAction(body, GAME_IDS);
  if (!parsed.value) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const preview = mysteryReviewsPreviewEnabled(request);
  if (!preview && !(await isAzitAdmin())) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }
  const action = parsed.value;
  if (preview) {
    const reviews = previewMysteryReviews(request);
    if ("remove" in action) reviews.delete(action.gameId);
    else {
      reviews.set(action.gameId, {
        gameId: action.gameId,
        rating: action.rating,
        body: action.body,
        updatedAt: new Date().toISOString(),
      });
    }
  } else {
    const supabase = serverSupabase();
    if (!supabase) return unavailable();
    const result =
      "remove" in action
        ? await supabase.from("mystery_reviews").delete().eq("game_id", action.gameId)
        : await supabase.from("mystery_reviews").upsert(
            {
              game_id: action.gameId,
              rating: action.rating,
              body: action.body,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "game_id" },
          );
    if (result.error) {
      console.error("[mystery-reviews] write failed:", result.error.code ?? "unknown");
      return unavailable();
    }
  }
  return NextResponse.json({ ok: true });
}

function toReview(row: Row): MysteryReview {
  return {
    gameId: row.game_id,
    rating: row.rating,
    body: row.body,
    updatedAt: row.updated_at,
  };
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
    { error: "머더 미스터리 리뷰를 처리할 수 없습니다. 잠시 후 다시 시도해주세요." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
