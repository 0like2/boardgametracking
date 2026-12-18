export type Candidate = {
  id: string; name: string; english: string; image: string; slug: string;
  source?: string; mystery?: boolean; year?: number;
  mysteryNo?: number; series?: string; groupId?: string; parts?: Candidate[];
};

export function mysteryBallot(catalog: Candidate[]) {
  return catalog.filter(g => g.mystery && (!g.groupId || g.groupId === g.id))
    .sort((a, b) => (a.mysteryNo ?? Infinity) - (b.mysteryNo ?? Infinity))
    .map(g => {
      if (!g.series) return g;
      const parts = catalog.filter(part => part.groupId === g.id);
      return { ...g, name: g.series, parts, english: parts.map(part => part.name).join(" ") };
    });
}

export function gameKey(title: string) {
  return title.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

export function gameLink(game: Candidate) {
  return game.slug ? `/game/${game.slug}` : game.source || "#results";
}

export type Gift = Candidate & { count: number };

export function treePage(results: Gift[], mine: string | null, page: number) {
  // Keep the visitor's gift on top, without reordering the actual leaderboard.
  const own = results.find(g => g.id === mine);
  const rest = results.filter(g => g !== own);
  const size = own ? 5 : 6;
  const pages = Math.max(1, Math.ceil(rest.length / size));
  const current = Math.min(page, pages - 1);
  const gifts = rest.slice(current * size, (current + 1) * size);
  if (own) gifts.unshift(own);
  return { gifts, pages, current };
}
