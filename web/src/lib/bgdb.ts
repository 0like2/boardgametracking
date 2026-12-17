import type { Candidate } from "./award-tree";

const API = "https://api.theboardgamedb.com";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ALIASES: Record<string, string> = {
  "카스카디아": "Cascadia",
  "하모니즈": "Harmonies",
  "아줄": "Azul",
  "듄임페리움업라이징": "Dune Imperium Uprising",
};

type BGDBGame = {
  id?: unknown;
  slug?: unknown;
  name?: unknown;
  originalName?: unknown;
  yearPublished?: unknown;
  thumbnail?: unknown;
  imageAcceptable?: unknown;
};

export async function searchBGDB(query: string): Promise<Candidate[]> {
  const cleaned = query.trim().replace(/\s+/g, " ").slice(0, 80);
  if (cleaned.length < 2) return [];
  const translated = ALIASES[cleaned.replace(/\s/g, "")] ?? cleaned;
  const response = await request(`/v1/search?q=${encodeURIComponent(translated)}&limit=8`);
  const payload = await json(response);
  if (!Array.isArray(payload.data)) throw new Error("BGDB returned an invalid search response");
  return payload.data.map(candidate).filter((item): item is Candidate => item !== null);
}

export async function getBGDB(id: string): Promise<Candidate | null> {
  const uuid = id.startsWith("bgdb-") ? id.slice(5) : "";
  if (!UUID.test(uuid)) return null;
  const response = await request(`/v1/games/${uuid}`, true);
  if (response.status === 404) return null;
  const payload = await json(response);
  return candidate(payload.data);
}

async function request(path: string, allowNotFound = false): Promise<Response> {
  const response = await fetch(API + path, {
    cache: "force-cache",
    redirect: "error",
    signal: AbortSignal.timeout(5_000),
    next: { revalidate: 86_400 },
    headers: { Accept: "application/json" },
  });
  if (!response.ok && !(allowNotFound && response.status === 404)) {
    throw new Error(`BGDB request failed (${response.status})`);
  }
  return response;
}

async function json(response: Response): Promise<{ data?: unknown }> {
  try {
    const value: unknown = await response.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
    return value as { data?: unknown };
  } catch {
    throw new Error("BGDB returned invalid JSON");
  }
}

function candidate(value: unknown): Candidate | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const game = value as BGDBGame;
  if (typeof game.id !== "string" || !UUID.test(game.id)) return null;
  if (typeof game.name !== "string" || !game.name.trim()) return null;
  if (typeof game.slug !== "string" || !SLUG.test(game.slug)) return null;
  const image = cover(game.thumbnail, game.imageAcceptable);
  return {
    id: `bgdb-${game.id}`,
    name: game.name.trim().slice(0, 120),
    english: typeof game.originalName === "string" ? game.originalName.trim().slice(0, 120) : "",
    slug: "",
    image,
    source: `https://theboardgamedb.com/game/${game.slug}`,
    year: Number.isInteger(game.yearPublished) ? Number(game.yearPublished) : undefined,
  } as Candidate;
}

function cover(value: unknown, acceptable: unknown): string {
  if (acceptable === false || typeof value !== "string") return "/club/dice.svg";
  if (!/^\/v1\/media\/covers\/[a-f0-9]{32,}(?:-w\d+)?\.(?:jpg|jpeg|png|webp)$/i.test(value)) {
    return "/club/dice.svg";
  }
  return API + value;
}
