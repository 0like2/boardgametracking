import otherGames from "../../data/games.b.json";
import { coverSrc, games } from "./games";
import { gameKey, type Candidate } from "./award-tree";

// Only public title and box information belongs in the ballot. No change to either inventory.
export const awardCandidates: Candidate[] = games.map(g => ({
  id: g.id, name: g.nameKr, english: g.nameEn, image: coverSrc(g), slug: g.slug, source: g.boardlifeUrl || undefined,
  mystery: !!g.mysteryNo, year: g.year ?? undefined,
  mysteryNo: g.mysteryNo, series: g.mysterySeries, groupId: g.mysteryGroupId,
}));
const byTitle = new Map<string, Candidate>();
const ids = new Set<string>();
function index(g: Candidate) {
  ids.add(g.id);
  if (g.series && g.groupId === g.id) byTitle.set(gameKey(g.series), g);
  for (const title of [g.name, g.english]) {
    if (gameKey(title)) byTitle.set(gameKey(title), g);
  }
}
awardCandidates.forEach(index);
for (const other of otherGames) {
  if (other.id === "5222") continue; // Sold 7 Wonders Duel also appears in collection B.
  const g: Candidate = {
    id: other.id, name: other.nameKr, english: other.nameEn, image: `/covers/${other.id}.jpg`, slug: "",
    source: other.boardlifeUrl, year: other.year ?? undefined,
  };
  if (ids.has(g.id) || byTitle.has(gameKey(g.name)) || byTitle.has(gameKey(g.english))) continue;
  awardCandidates.push(g);
  index(g);
}
awardCandidates.sort((a,b) => a.name.localeCompare(b.name,"ko"));

export function matchTitle(name: string): Candidate | undefined {
  return byTitle.get(gameKey(name));
}
