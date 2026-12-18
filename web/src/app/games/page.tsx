import { GameBrowser } from "@/components/GameBrowser";
import { allGameTypes, games, materialCount } from "@/lib/games";
import { SOCIAL } from "@/lib/site";

export default async function GamesPage({ searchParams }: { searchParams?: Promise<{ q?: string }> }) {
  const query = (await searchParams)?.q;
  const initialQuery = typeof query === "string" ? query.trim().slice(0, 160) : "";
  const withMaterials = games.filter((g) => materialCount(g) > 0).length;
  return (
    <>
      <div className="wrap pt-9">
        <h1 className="display text-4xl">{SOCIAL ? "게임 찾기" : "소장 보드게임"}</h1>
        <p className="mt-2 text-sm text-ink-dim">소장 게임 {games.length}종 · 자료가 있는 게임 {withMaterials}종</p>
      </div>
      <GameBrowser key={initialQuery} initialQuery={initialQuery} games={games} gameTypes={allGameTypes()} />
    </>
  );
}
