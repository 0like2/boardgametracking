import { NextResponse } from "next/server";

import { isAzitAdmin } from "@/lib/azit-admin";
import { rentalAdminUpdate, validRentalDates, type AdminRental, type RentalStatus } from "@/lib/rental";
import { sameOrigin } from "@/lib/origin";
import { SOCIAL } from "@/lib/site";
import { serverSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type Row = {
  id: string;
  status: RentalStatus;
  name: string;
  contact: string;
  created_at: string;
  payload: Record<string, string>;
};

const SELECT = "id, status, name, contact, created_at, payload";

export async function GET() {
  if (!SOCIAL) return new NextResponse(null, { status: 404 });
  if (!(await isAzitAdmin())) return forbidden();
  const supabase = serverSupabase();
  if (!supabase) return unavailable();

  const { data, error } = await supabase
    .from("requests")
    .select(SELECT)
    .eq("type", "rental")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error || data?.length === 500) {
    console.error("[rentals/admin] query failed or exceeded limit:", error?.code ?? "limit");
    return unavailable();
  }
  return NextResponse.json(
    { rentals: ((data ?? []) as Row[]).map(toAdminRental) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
  if (!SOCIAL) return new NextResponse(null, { status: 404 });
  if (!(await isAzitAdmin())) return forbidden();
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: "허용되지 않은 요청입니다." }, { status: 403 });
  }
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return NextResponse.json({ error: "JSON 형식으로 요청해주세요." }, { status: 415 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  const update = rentalAdminUpdate(body);
  if (!update) return NextResponse.json({ error: "변경 내용을 다시 확인해주세요." }, { status: 400 });

  const supabase = serverSupabase();
  if (!supabase) return unavailable();
  const { data: current, error: readError } = await supabase
    .from("requests")
    .select(SELECT)
    .eq("id", update.id)
    .eq("type", "rental")
    .maybeSingle();
  if (readError) return unavailable();
  if (!current) return NextResponse.json({ error: "대여 신청을 찾을 수 없습니다." }, { status: 404 });

  const row = current as Row;
  const approving = update.status === "approved";
  const { gameSlug, pickupDate, returnDate } = row.payload;
  if (approving && (!gameSlug || !validRentalDates(pickupDate, returnDate))) {
    return NextResponse.json({ error: "게임과 대여 기간을 확인한 뒤 다시 신청해 주세요." }, { status: 400 });
  }
  const { data, error } = await supabase
    .from("requests")
    .update({
      status: update.status,
      ...(approving ? { rental_game_slug: gameSlug, rental_start: pickupDate, rental_end: returnDate } : {}),
    })
    .eq("id", update.id)
    .eq("type", "rental")
    .eq("status", row.status)
    .select(SELECT)
    .maybeSingle();
  if (error?.code === "23P01") {
    return NextResponse.json(
      { error: "이 기간에 이미 확정된 대여가 있습니다." },
      { status: 409 },
    );
  }
  if (error) {
    console.error("[rentals/admin] update failed:", error.code ?? "unknown");
    return unavailable();
  }
  if (!data) {
    return NextResponse.json(
      { error: "다른 관리자가 먼저 변경했습니다. 새로고침해주세요." },
      { status: 409 },
    );
  }
  return NextResponse.json({ rental: toAdminRental(data as Row) });
}

function toAdminRental(row: Row): AdminRental {
  return {
    id: row.id,
    status: row.status,
    name: row.name,
    contact: row.contact,
    gameSlug: row.payload.gameSlug,
    gameName: row.payload.gameName,
    pickupDate: row.payload.pickupDate,
    returnDate: row.payload.returnDate,
    note: row.payload.note ?? "",
    createdAt: row.created_at,
  };
}

function forbidden() {
  return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
}

function unavailable() {
  return NextResponse.json(
    { error: "대여 정보를 처리할 수 없습니다. 잠시 후 다시 시도해주세요." },
    { status: 503 },
  );
}
