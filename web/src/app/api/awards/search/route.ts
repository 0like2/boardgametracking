import { NextResponse } from "next/server";
import { matchTitle } from "@/lib/award-candidates";
import { validTitle } from "@/lib/awards";
import { searchBGDB } from "@/lib/bgdb";
import { SOCIAL } from "@/lib/site";

// Limit uncached lookup bursts independently of voting and local search.
const recent = new Map<string, number[]>();
export async function GET(request: Request) {
  if (!SOCIAL) return new NextResponse(null, { status: 404 });
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (query.length < 2 || query.length > 80 || !validTitle(query)) {
    return NextResponse.json({ error: "게임 이름을 2~80자로 검색해주세요." }, { status: 400 });
  }
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter(t => now - t < 60_000);
  if (hits.length >= 10) return NextResponse.json({ error: "잠시 후 다시 검색하거나 제목을 직접 입력해주세요." }, { status: 429 });
  if (recent.size > 5000) recent.clear();
  recent.set(ip, [...hits, now]);
  try {
    const candidates = (await searchBGDB(query)).map(g => matchTitle(g.name) ?? g);
    return NextResponse.json({ candidates }, { headers: { "Cache-Control": "private, max-age=600" } });
  } catch {
    return NextResponse.json({ error: "외부 검색에 연결하지 못했어요. 제목을 직접 적어 투표할 수 있어요." }, { status: 503 });
  }
}
