import { NextResponse } from "next/server";
import { awardCandidates, matchTitle } from "@/lib/award-candidates";
import { gameSearch } from "@/lib/game-search";
import { searchBGDB } from "@/lib/bgdb";
import { SOCIAL } from "@/lib/site";

// Limit uncached lookup bursts independently of voting and local search.
const recent = new Map<string, number[]>();
export async function GET(request: Request) {
  if (!SOCIAL) return new NextResponse(null, { status: 404 });
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  const search = gameSearch(query);
  if (!search.href || query.length > (search.id ? 160 : 80)) {
    return NextResponse.json({ error: "게임 이름이나 보드라이프 게임 주소를 확인해 주세요." }, { status: 400 });
  }
  const local = awardCandidates.filter(search.candidate);
  if (search.id || search.initials || query.length < 2) return NextResponse.json({ candidates: local });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter(t => now - t < 60_000);
  if (hits.length >= 10) return NextResponse.json({ error: "잠시 후 다시 검색하거나 제목을 직접 입력해주세요." }, { status: 429 });
  if (recent.size > 5000) recent.clear();
  recent.set(ip, [...hits, now]);
  try {
    const external = await searchBGDB(matchTitle(query)?.english || query);
    const found = new Map(local.map(g => [g.id, g]));
    for (const item of external) {
      const game = matchTitle(item.name) ?? item;
      found.set(game.id, game);
    }
    return NextResponse.json({ candidates: [...found.values()] }, { headers: { "Cache-Control": "private, max-age=600" } });
  } catch {
    if (local.length) return NextResponse.json({ candidates: local, unavailable: true });
    return NextResponse.json({ error: "외부 검색에 연결하지 못했어요. 제목을 직접 적어 투표할 수 있어요." }, { status: 503 });
  }
}
