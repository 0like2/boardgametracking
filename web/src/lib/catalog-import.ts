export type ImportCandidate = {
  id: string;
  nameKr: string;
};

export type CatalogImportValidation =
  | { games: ImportCandidate[]; error: null }
  | { games: null; error: string };

const ID_RE = /^[1-9]\d{0,11}$/;
const CONTROL_RE = /[\u0000-\u001f\u007f-\u009f]/;
export const MAX_IMPORT_GAMES = 200;

export function validateCatalogImport(input: unknown): CatalogImportValidation {
  if (!isExactObject(input, ["games"])) return invalid();
  const list = input.games;
  if (!Array.isArray(list) || list.length === 0 || list.length > MAX_IMPORT_GAMES) return invalid();

  const games: ImportCandidate[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!isExactObject(item, ["id", "nameKr"])) return invalid();
    if (typeof item.id !== "string" || !ID_RE.test(item.id)) return invalid();
    if (typeof item.nameKr !== "string") return invalid();
    const nameKr = item.nameKr.trim();
    if (!nameKr || nameKr.length > 200 || CONTROL_RE.test(nameKr)) return invalid();
    if (!seen.has(item.id)) {
      games.push({ id: item.id, nameKr });
      seen.add(item.id);
    }
  }
  return { games, error: null };
}

function isExactObject(value: unknown, keys: string[]): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const actual = Object.keys(value);
  return actual.length === keys.length && keys.every((key) => actual.includes(key));
}

function invalid(): CatalogImportValidation {
  return { games: null, error: "가져올 게임 목록을 다시 확인해주세요." };
}
