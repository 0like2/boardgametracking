import assert from "node:assert/strict";
import test from "node:test";

import {
  mysteryReviewsPreviewEnabled,
  parseMysteryReviewAction,
} from "../src/lib/mystery-reviews.ts";

const ids = new Set(["mystery-1"]);

test("review input accepts owned mystery games and normalizes safe text", () => {
  assert.deepEqual(
    parseMysteryReviewAction(
      { gameId: "mystery-1", rating: 5, body: "  스포일러 없이\n즐거웠어요.  " },
      ids,
    ).value,
    { gameId: "mystery-1", rating: 5, body: "스포일러 없이 즐거웠어요." },
  );
  assert.deepEqual(
    parseMysteryReviewAction({ gameId: "mystery-1", remove: true }, ids).value,
    { gameId: "mystery-1", remove: true },
  );
});

test("review input rejects unknown games, invalid ratings, and oversized text", () => {
  assert.equal(parseMysteryReviewAction({ gameId: "other", rating: 5, body: "좋아요" }, ids).value, null);
  for (const rating of [0, 1.5, 6, "5"]) {
    assert.equal(parseMysteryReviewAction({ gameId: "mystery-1", rating, body: "좋아요" }, ids).value, null);
  }
  assert.equal(parseMysteryReviewAction({ gameId: "mystery-1", rating: 5, body: "" }, ids).value, null);
  assert.equal(parseMysteryReviewAction({ gameId: "mystery-1", rating: 5, body: "가".repeat(601) }, ids).value, null);
});

test("preview requires every development fixture condition and a loopback host", () => {
  Reflect.set(process.env, "NODE_ENV", "development");
  process.env.SUPABASE_SERVICE_ROLE_KEY = "local-fixture";
  process.env.AWARDS_PREVIEW = "1";
  assert.equal(mysteryReviewsPreviewEnabled(new Request("http://127.0.0.1:3468/api/mystery-reviews")), true);
  assert.equal(mysteryReviewsPreviewEnabled(new Request("http://localhost:3468/api/mystery-reviews")), true);
  assert.equal(mysteryReviewsPreviewEnabled(new Request("http://[::1]:3468/api/mystery-reviews")), true);
  assert.equal(mysteryReviewsPreviewEnabled(new Request("https://club.example/api/mystery-reviews")), false);
  process.env.SUPABASE_SERVICE_ROLE_KEY = "not-the-fixture";
  assert.equal(mysteryReviewsPreviewEnabled(new Request("http://127.0.0.1:3468/api/mystery-reviews")), false);
  process.env.SUPABASE_SERVICE_ROLE_KEY = "local-fixture";
  process.env.AWARDS_PREVIEW = "0";
  assert.equal(mysteryReviewsPreviewEnabled(new Request("http://127.0.0.1:3468/api/mystery-reviews")), false);
});
