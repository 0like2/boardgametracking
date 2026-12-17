import type { Candidate } from "./award-tree";

export const categories = ["game", "mystery", "wish"] as const;
export type Category = typeof categories[number];
export type Ballot = { votes: Record<string, number>; mine: string | null };
export type VoteRow = { voter_id: string; game_id: string; category: Category; nominee: Candidate | null };
export type AwardBoard = {
  ballots: Record<Category, Ballot>; nominees: Candidate[]; messages: AwardMessage[];
  admin: boolean; preview: boolean;
};

export function tally(rows: Iterable<VoteRow>, voterId: string) {
  const ballots: Record<Category, Ballot> = {
    game: { votes: {}, mine: null }, mystery: { votes: {}, mine: null }, wish: { votes: {}, mine: null },
  };
  const nominees = new Map<string, Candidate>();
  for (const row of rows) {
    const ballot = ballots[row.category];
    ballot.votes[row.game_id] = (ballot.votes[row.game_id] ?? 0) + 1;
    if (row.voter_id === voterId) ballot.mine = row.game_id;
    if (row.nominee) {
      const mystery = row.category === "mystery" || !!nominees.get(row.game_id)?.mystery;
      nominees.set(row.game_id, { ...row.nominee, mystery });
    }
  }
  return { ballots, nominees: [...nominees.values()] };
}

export type AwardMessage = {
  id: string;
  nickname: string;
  body: string;
  gameId: string | null;
  createdAt: string;
};

export type AwardAction =
  | { action: "vote"; category: Category; gameId: string }
  | { action: "nominate"; category: Category; title: string }
  | { action: "message"; nickname: string; body: string; gameId: string | null }
  | { action: "hide"; id: string };

type PreviewMessage = AwardMessage & { voterId: string; hidden: boolean };
type PreviewState = { votes: Map<string, VoteRow>; messages: Map<string, PreviewMessage> };

const globalAwards = globalThis as typeof globalThis & { __awardsPreview?: PreviewState };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CONTACT_RE = /(?:https?:\/\/|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[\s().-]?){9,}|(?:카톡|카카오|오픈채팅|텔레그램)\s*(?:id|아이디|링크)?)/i;

export function awardsPreviewEnabled(): boolean {
  return process.env.NODE_ENV === "development" && process.env.AWARDS_PREVIEW === "1";
}

export function previewAwards(): PreviewState {
  if (!awardsPreviewEnabled()) throw new Error("Awards preview is disabled");
  return (globalAwards.__awardsPreview ??= { votes: new Map(), messages: new Map() });
}

export function validUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export function parseAwardAction(body: unknown, validGameIds: ReadonlySet<string>): { value: AwardAction | null; error: string | null } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return invalid("요청 내용을 다시 확인해주세요.");
  const input = body as Record<string, unknown>;
  if (input.action === "vote" || input.action === "nominate") {
    const category = input.category === undefined ? "game" : input.category;
    if (category !== "game" && category !== "mystery" && category !== "wish") return invalid("투표 부문을 선택해주세요.");
    if (input.action === "nominate") {
      const title = clean(input.title).normalize("NFKC");
      if (!validTitle(title)) return invalid("연락처나 링크 없이 게임 이름만 1~90자로 적어주세요.");
      return { value: { action: "nominate", category, title }, error: null };
    }
    if (typeof input.gameId !== "string" || !(validGameIds.has(input.gameId) || isExternalId(input.gameId))) {
      return invalid("목록에 있는 게임을 선택해주세요.");
    }
    return { value: { action: "vote", category, gameId: input.gameId }, error: null };
  }
  if (input.action === "message") {
    const nickname = clean(input.nickname);
    const message = clean(input.body);
    if (nickname.length < 2 || nickname.length > 20) return invalid("별명은 2~20자로 입력해주세요.");
    if (!message || message.length > 80) return invalid("한마디는 1~80자로 입력해주세요.");
    if (CONTACT_RE.test(`${nickname} ${message}`)) return invalid("연락처, 이메일, 외부 링크는 남길 수 없어요.");
    if (/(.)\1{6,}/u.test(message) || repeatedWords(message)) return invalid("같은 내용을 반복하지 말고 한마디로 적어주세요.");
    const gameId = input.gameId == null || input.gameId === "" ? null : input.gameId;
    if (gameId !== null && (typeof gameId !== "string" || !(validGameIds.has(gameId) || isExternalId(gameId) || /^title-[a-f0-9]{24}$/.test(gameId)))) return invalid("연결할 게임을 다시 선택해주세요.");
    return { value: { action: "message", nickname, body: message, gameId }, error: null };
  }
  if (input.action === "hide") {
    if (!validUuid(input.id)) return invalid("숨길 글을 찾을 수 없습니다.");
    return { value: { action: "hide", id: input.id }, error: null };
  }
  return invalid("지원하지 않는 요청입니다.");
}

export function validTitle(title: string): boolean {
  return title.length <= 90 && /[\p{L}\p{N}]/u.test(title) && !CONTACT_RE.test(title)
    && !/[<>@\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]|\b[\w-]+\.(?:com|net|org|kr|io)\b/i.test(title);
}

function isExternalId(id: string) {
  return id.startsWith("bgdb-") && validUuid(id.slice(5));
}

function clean(value: unknown): string {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim() : "";
}

function repeatedWords(value: string): boolean {
  const words = value.toLowerCase().split(/\s+/).filter(Boolean);
  return words.length >= 4 && new Set(words).size <= Math.ceil(words.length / 3);
}

function invalid(error: string) {
  return { value: null, error };
}
