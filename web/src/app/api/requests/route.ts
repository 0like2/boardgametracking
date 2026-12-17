import { NextResponse } from "next/server";

import { gamesBySlug } from "@/lib/games";
import { type AppRequest, notify } from "@/lib/notify";
import { validRentalDates } from "@/lib/rental";
import { SOCIAL } from "@/lib/site";
import { serverSupabase } from "@/lib/supabase";

export const runtime = "nodejs";

const MAX_FIELD = 500;

/**
 * In-memory throttle. Good enough to stop an accidental double-tap or a bored
 * visitor spamming the webhook; it resets on cold start, which is fine because
 * the only cost of a miss is one extra Discord message.
 */
const RATE_LIMIT = 5;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);

  if (hits.size > 5000) hits.clear();
  return recent.length > RATE_LIMIT;
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim().slice(0, MAX_FIELD) : "";
}

function parse(body: Record<string, unknown>): Exclude<AppRequest, { type: "space" }> | null {
  const name = str(body.name);
  const contact = str(body.contact);
  if (!name || !contact) return null;

  if (body.type === "rental") {
    const game = gamesBySlug.get(str(body.gameSlug));
    const pickupDate = str(body.pickupDate);
    const returnDate = str(body.returnDate);
    if (!game || !validRentalDates(pickupDate, returnDate)) return null;
    return {
      type: "rental",
      name,
      contact,
      gameName: game.nameKr,
      gameSlug: game.slug,
      pickupDate,
      returnDate,
      note: str(body.note),
    };
  }

  if (body.type === "meetup") {
    // Only availability is asked for — the host picks the actual date and place.
    return {
      type: "meetup",
      name,
      contact,
      days: str(body.days),
      games: str(body.games),
    };
  }

  return null;
}

export async function POST(request: Request) {
  if (!SOCIAL) return new NextResponse(null, { status: 404 });
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";

  if (rateLimited(ip)) {
    return NextResponse.json(
      { error: "잠시 후 다시 시도해주세요. (요청이 너무 잦습니다)" },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  // Honeypot: real people leave this hidden field empty.
  if (str(body.website)) {
    return NextResponse.json({ ok: true, delivered: [] });
  }

  const req = parse(body);
  if (!req) {
    return NextResponse.json(
      { error: "이름, 연락처와 필수 항목을 채워주세요." },
      { status: 400 },
    );
  }

  const supabase = serverSupabase();
  if (!supabase) {
    return NextResponse.json(
      { error: "지금은 신청을 받을 수 없습니다. 직접 연락 부탁드립니다." },
      { status: 503 },
    );
  }
  if (req.type === "rental") {
    const { data, error } = await supabase.from("requests").select("id")
      .eq("type", "rental").eq("status", "approved").eq("rental_game_slug", req.gameSlug)
      .lte("rental_start", req.returnDate).gte("rental_end", req.pickupDate).limit(1);
    if (error) return NextResponse.json({ error: "대여 일정을 확인할 수 없어요. 잠시 후 다시 시도해주세요." }, { status: 503 });
    if (data?.length) return NextResponse.json({ error: "이미 확정된 대여 일정과 겹쳐요. 다른 날짜를 선택해주세요." }, { status: 409 });
  }
  const payload = req.type === "rental"
    ? {
        type: req.type,
        gameName: req.gameName,
        gameSlug: req.gameSlug,
        pickupDate: req.pickupDate,
        returnDate: req.returnDate,
        note: req.note,
      }
    : { type: req.type, days: req.days, games: req.games };
  const { error } = await supabase.from("requests").insert({
    type: req.type,
    name: req.name,
    contact: req.contact,
    payload,
  });
  if (error) {
    console.error("[requests] supabase insert failed:", error.code ?? "unknown");
    return NextResponse.json(
      { error: "신청을 저장하지 못했습니다. 잠시 후 다시 시도해주세요." },
      { status: 503 },
    );
  }

  const { delivered, failed } = await notify(req);
  return NextResponse.json({ ok: true, saved: true, delivered, failed });
}
