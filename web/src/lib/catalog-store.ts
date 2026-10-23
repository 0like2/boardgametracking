import type { Game } from "@/lib/games";
import { allKnownGames, games as baseGames } from "@/lib/games";
import type { ImportCandidate } from "@/lib/catalog-import";
import { validateCatalogImport } from "@/lib/catalog-import";
import { COLLECTION } from "@/lib/site";
import { serverSupabase } from "@/lib/supabase";

type StoredRow = { game_id: unknown; game: unknown; imported_at: unknown };

const knownById = new Map(allKnownGames.map((game) => [game.id, game]));
const baseIds = new Set(baseGames.map((game) => game.id));

export async function loadCatalog(): Promise<{ games: Game[]; error: string | null }> {
  if (COLLECTION === "b") return { games: baseGames, error: null };
  const supabase = serverSupabase();
  if (!supabase) return loadFailure("컬렉션 저장소가 설정되지 않았습니다.");

  const rows: StoredRow[] = [];
  try {
    for (let page = 0; page < 100; page += 1) {
      const { data, error } = await supabase
        .from("catalog_games")
        .select("game_id, game, imported_at")
        .order("imported_at", { ascending: true })
        .order("game_id", { ascending: true })
        .range(page * 1000, page * 1000 + 999);
      if (error || !Array.isArray(data)) {
        console.error("[catalog] read failed:", error?.code ?? "invalid_response");
        return loadFailure("추가한 게임을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.");
      }
      rows.push(...(data as StoredRow[]));
      if (data.length < 1000) break;
      if (page === 99) return loadFailure("추가한 게임이 너무 많아 전체 목록을 불러오지 못했습니다.");
    }
  } catch {
    console.error("[catalog] read failed: request_threw");
    return loadFailure("추가한 게임을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.");
  }

  const merged = [...baseGames];
  const ids = new Set(baseIds);
  let invalid = false;
  for (const row of rows) {
    const game = storedGame(row);
    if (game && !ids.has(game.id)) {
      merged.push(game);
      ids.add(game.id);
    } else if (!game) invalid = true;
  }
  return {
    games: merged,
    error: invalid ? "저장된 게임 일부가 올바르지 않아 제외했습니다." : null,
  };
}

export async function importCatalog(games: ImportCandidate[]): Promise<{
  added: number;
  duplicates: number;
  error: string | null;
}> {
  const pending = games.filter((game) => !baseIds.has(game.id));
  if (pending.length === 0) return { added: 0, duplicates: games.length, error: null };
  const supabase = serverSupabase();
  if (!supabase) return saveFailure();

  const importedAt = new Date().toISOString();
  const rows = pending.map((candidate) => ({
    game_id: candidate.id,
    game: canonicalGame(candidate, importedAt),
  }));
  try {
    const { data, error } = await supabase
      .from("catalog_games")
      .upsert(rows, { onConflict: "game_id", ignoreDuplicates: true })
      .select("game_id");
    if (error || !Array.isArray(data)) {
      console.error("[catalog] import failed:", error?.code ?? "invalid_response");
      return saveFailure();
    }
    const added = data.length;
    return { added, duplicates: games.length - added, error: null };
  } catch {
    console.error("[catalog] import failed: request_threw");
    return saveFailure();
  }
}

function storedGame(row: StoredRow): Game | null {
  if (typeof row.game_id !== "string" || typeof row.imported_at !== "string") return null;
  if (!Number.isFinite(Date.parse(row.imported_at))) return null;
  if (!row.game || typeof row.game !== "object" || Array.isArray(row.game)) return null;
  const value = row.game as Record<string, unknown>;
  if (value.id !== row.game_id) return null;
  const checked = validateCatalogImport({ games: [{ id: row.game_id, nameKr: value.nameKr }] });
  if (!checked.games) return null;
  return canonicalGame(checked.games[0], row.imported_at);
}

function canonicalGame(candidate: ImportCandidate, addedAt: string): Game {
  const known = knownById.get(candidate.id);
  if (known) return { ...known, slug: `boardlife-${candidate.id}`, addedAt };
  return {
    id: candidate.id,
    slug: `boardlife-${candidate.id}`,
    bggId: null,
    nameKr: candidate.nameKr,
    nameEn: "",
    summary: "",
    description: "",
    baseGame: null,
    year: null,
    batch: "",
    minPlayers: 0,
    maxPlayers: 0,
    bestPlayers: [],
    recPlayers: [],
    rank: null,
    minTime: null,
    maxTime: null,
    minAge: null,
    weight: null,
    rating: null,
    gameType: "",
    categories: [],
    mechanics: [],
    designers: [],
    languageDependence: null,
    imageUrl: "",
    boardlifeUrl: `https://boardlife.co.kr/game/${candidate.id}`,
    boardlifeFiles: [],
    materials: [],
    addedAt,
  };
}

function loadFailure(error: string) {
  return { games: baseGames, error };
}

function saveFailure() {
  return { added: 0, duplicates: 0, error: "게임을 저장하지 못했습니다. 잠시 후 다시 시도해주세요." };
}
