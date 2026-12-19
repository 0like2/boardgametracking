import type { Game } from "./games";
import type { ShelfLocation } from "./shelf";
import { rooms, spines } from "./shelf-art.ts";
import { shelfCode } from "./shelf-order.ts";

export const cabinets: Record<string, string> = {
  A: "왼쪽 철제 책장", B: "가운데 나무 책장", C: "오른쪽 작은 책장",
};
export const codes = Object.keys(rooms);
export const rowTitle = (code: string) => code === "AF" ? "냉장고 위" : code.endsWith("0") ? "책장 맨 위" : code.slice(1) + "단";
export const rowLabel = (code: string) => cabinets[code[0]] + " · " + rowTitle(code);

// Only the API response links games to physical shelves. Keep an empty space when a numbered slot is hidden.
export function arrangeRoom(games: Game[], locations: Map<string, ShelfLocation>) {
  const layout = new Map<string, (Game | undefined)[]>();
  let count = 0;
  const pending: [string, Game][] = [];
  for (const game of games) {
    const location = locations.get(game.id);
    const code = location && shelfCode(location);
    if (!location || !code || !codes.includes(code)) continue;
    count++;
    const row = layout.get(code) ?? [];
    layout.set(code, row);
    const index = Number(/^(\d+)번$/.exec(location.slot)?.[1]) - 1;
    if (index >= 0 && index < (spines[code]?.length ?? 0) && !row[index]) row[index] = game;
    else pending.push([code, game]);
  }
  for (const [code, game] of pending) {
    const row = layout.get(code)!;
    const free = row.findIndex(slot => !slot);
    if (free < 0) row.push(game);
    else row[free] = game;
  }
  return { layout, count };
}
