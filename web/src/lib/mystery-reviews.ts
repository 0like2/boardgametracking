export type MysteryReview = {
  gameId: string;
  rating: number;
  body: string;
  updatedAt: string;
};

export type MysteryReviewAction =
  | { gameId: string; rating: number; body: string }
  | { gameId: string; remove: true };

type PreviewState = Map<string, MysteryReview>;

const globalReviews = globalThis as typeof globalThis & {
  __mysteryReviewsPreview?: PreviewState;
};

export function mysteryReviewsPreviewEnabled(request: Request): boolean {
  const host = request.headers.get("host") ?? new URL(request.url).host;
  const hostname = host.startsWith("[")
    ? host.slice(1, host.indexOf("]"))
    : host.split(":")[0];
  return (
    process.env.NODE_ENV === "development" &&
    process.env.SUPABASE_SERVICE_ROLE_KEY === "local-fixture" &&
    process.env.AWARDS_PREVIEW === "1" &&
    (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1")
  );
}

export function previewMysteryReviews(request: Request): PreviewState {
  if (!mysteryReviewsPreviewEnabled(request)) {
    throw new Error("Mystery review preview is disabled");
  }
  return (globalReviews.__mysteryReviewsPreview ??= new Map());
}

export function parseMysteryReviewAction(
  body: unknown,
  validGameIds: ReadonlySet<string>,
): { value: MysteryReviewAction | null; error: string | null } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return invalid("리뷰 내용을 다시 확인해주세요.");
  }
  const input = body as Record<string, unknown>;
  if (typeof input.gameId !== "string" || !validGameIds.has(input.gameId)) {
    return invalid("소장 중인 머더 미스터리를 선택해주세요.");
  }
  if (input.remove === true) {
    return { value: { gameId: input.gameId, remove: true }, error: null };
  }
  const bodyText =
    typeof input.body === "string"
      ? input.body.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim()
      : "";
  if (!Number.isInteger(input.rating) || Number(input.rating) < 1 || Number(input.rating) > 5) {
    return invalid("별점은 1점부터 5점까지 선택해주세요.");
  }
  if (!bodyText || bodyText.length > 600) {
    return invalid("리뷰는 1~600자로 적어주세요.");
  }
  return {
    value: { gameId: input.gameId, rating: Number(input.rating), body: bodyText },
    error: null,
  };
}

function invalid(error: string) {
  return { value: null, error };
}
