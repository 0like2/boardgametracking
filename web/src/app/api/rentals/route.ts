import { NextResponse } from "next/server";

import { kstDateString, type PublicRental, type RentalStatus } from "@/lib/rental";
import { SOCIAL } from "@/lib/site";
import { serverSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type Row = { id: string; status: RentalStatus; payload: Record<string, string> };

export async function GET() {
  if (!SOCIAL) return new NextResponse(null, { status: 404 });
  const supabase = serverSupabase();
  if (!supabase) return unavailable();

  const { data, error } = await supabase
    .from("requests")
    .select("id, status, payload")
    .eq("type", "rental")
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error || data?.length === 500) {
    console.error("[rentals] availability query failed or exceeded limit:", error?.code ?? "limit");
    return unavailable();
  }

  const today = kstDateString();
  const rentals: PublicRental[] = ((data ?? []) as Row[])
    .map((row) => ({
      id: row.id,
      status: row.status,
      gameSlug: row.payload.gameSlug,
      gameName: row.payload.gameName,
      pickupDate: row.payload.pickupDate,
      returnDate: row.payload.returnDate,
    }))
    .filter((row) => row.gameSlug && row.returnDate >= today);

  return NextResponse.json({ rentals }, { headers: { "Cache-Control": "no-store" } });
}

function unavailable() {
  return NextResponse.json(
    { error: "대여 현황을 불러올 수 없습니다. 잠시 후 다시 시도해주세요." },
    { status: 503 },
  );
}
