export type ShelfLocation = {
  gameId: string;
  bookcase: string;
  row: number;
  slot: string;
  isPublic: boolean;
};

export type ShelfAction = ShelfLocation | { gameId: string; remove: true };

const UNSAFE = /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]|https?:\/\/|www\.|@|(?:\d[\s().-]?){9,}/iu;

export function parseShelfAction(
  body: unknown,
  validGameIds: ReadonlySet<string>,
): { value: ShelfAction | null; error: string | null } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return invalid("책장 위치를 다시 확인해주세요.");
  const input = body as Record<string, unknown>;
  if (typeof input.gameId !== "string" || !validGameIds.has(input.gameId)) {
    return invalid("소장 중인 게임을 선택해주세요.");
  }
  if (input.remove === true) return { value: { gameId: input.gameId, remove: true }, error: null };

  const bookcase = safeText(input.bookcase);
  const slot = safeText(input.slot);
  if (!bookcase || bookcase.length > 12) {
    return invalid("책장 이름은 연락처나 링크 없이 1~12자로 적어주세요.");
  }
  if (slot === null || slot.length > 12) {
    return invalid("칸 위치는 연락처나 링크 없이 12자 이내로 적어주세요.");
  }
  if (!Number.isInteger(input.row) || Number(input.row) < 0 || Number(input.row) > 30) {
    return invalid("책장 위는 0, 선반은 1~30 사이의 정수로 적어주세요.");
  }
  if (typeof input.isPublic !== "boolean") return invalid("위치 공개 여부를 선택해주세요.");
  return {
    value: { gameId: input.gameId, bookcase, row: Number(input.row), slot, isPublic: input.isPublic },
    error: null,
  };
}

function safeText(value: unknown) {
  return typeof value === "string" && !UNSAFE.test(value) ? value.replace(/\s+/gu, " ").trim() : null;
}

function invalid(error: string) {
  return { value: null, error };
}
