import type { ImportCandidate } from "./catalog-import";

export function boardlifeId(value: string): string | null {
  try {
    const url = new URL(value, "https://boardlife.co.kr/collection");
    if (url.protocol !== "https:" || !["boardlife.co.kr", "www.boardlife.co.kr"].includes(url.hostname) || url.username || url.password || url.port) return null;
    const id = url.searchParams.get("game") ?? /^\/game\/(\d+)(?:\/|$)/.exec(url.pathname)?.[1];
    return id && /^[1-9]\d{0,11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function mergeCandidates(...lists: ImportCandidate[][]): ImportCandidate[] {
  const unique = new Map<string, ImportCandidate>();
  for (const game of lists.flat()) {
    if (!unique.has(game.id) || (!unique.get(game.id)!.nameKr && game.nameKr)) unique.set(game.id, game);
  }
  return [...unique.values()];
}

/** Clipboard text and exported lists contain data, never executable markup. */
export function candidatesFromText(source: string): ImportCandidate[] {
  const text = source.trim();
  if (text.startsWith("[") || text.startsWith("{")) {
    const parsed: unknown = JSON.parse(text);
    const entries = Array.isArray(parsed) ? parsed : parsed && typeof parsed === "object" && "games" in parsed ? parsed.games : null;
    if (!Array.isArray(entries)) throw new Error("게임 목록 배열이 있는 JSON 파일을 선택해주세요.");
    const games = entries.map((entry): ImportCandidate => {
      if (!entry || typeof entry !== "object") throw new Error("게임 목록 형식을 확인해주세요.");
      const value = entry as Record<string, unknown>;
      const id = typeof value.id === "string" && /^[1-9]\d{0,11}$/.test(value.id) ? value.id : typeof value.url === "string" ? boardlifeId(value.url) : null;
      if (!id) throw new Error("각 게임에 올바른 보드라이프 ID 또는 링크가 필요해요.");
      return { id, nameKr: typeof value.nameKr === "string" ? value.nameKr.trim() : "" };
    });
    return mergeCandidates(games);
  }
  const games: ImportCandidate[] = [];
  for (const line of text.split(/\r?\n/)) {
    const links = line.match(/https?:\/\/[^\s<>"']+/gi) ?? [];
    for (const link of links) {
      const id = boardlifeId(link.replace(/[),.;\]}]+$/, ""));
      if (!id) continue;
      const nameKr = links.length === 1 ? line.replace(link, "").replace(/^[\s|,;·-]+|[\s|,;·-]+$/g, "").trim() : "";
      games.push({ id, nameKr });
    }
  }
  return mergeCandidates(games);
}
