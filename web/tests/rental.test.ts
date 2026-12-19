import assert from "node:assert/strict";
import test from "node:test";

import { kstDateString, rentalAdminUpdate, rentalsByGame, validRentalDates } from "../src/lib/rental.ts";

const now = new Date("2026-12-17T16:00:00Z"); // 2026-12-18 01:00 KST

test("rental periods use Korean dates and require a real, future chronological range", () => {
  assert.equal(kstDateString(now), "2026-12-18");
  assert.equal(validRentalDates("2026-12-18", "2026-12-18", now), true);
  assert.equal(validRentalDates("2026-12-20", "2026-12-22", now), true);
  assert.equal(validRentalDates("2026-12-17", "2026-12-20", now), false);
  assert.equal(validRentalDates("2026-12-20", "2026-12-19", now), false);
  assert.equal(validRentalDates("2026-02-30", "2026-03-02", now), false);
  assert.equal(validRentalDates("", "2026-12-20", now), false);
});

test("rental admin accepts only UUIDs and supported lifecycle states", () => {
  const id = "10000000-0000-4000-8000-000000000001";
  assert.deepEqual(rentalAdminUpdate({ id, status: "approved" }), { id, status: "approved" });
  assert.deepEqual(rentalAdminUpdate({ id, status: "done" }), { id, status: "done" });
  assert.equal(rentalAdminUpdate({ id: "bad", status: "approved" }), null);
  assert.equal(rentalAdminUpdate({ id, status: "deleted" }), null);
  assert.equal(rentalAdminUpdate(null), null);
});

test("rental list and reservation form show the nearest booking first for each game", () => {
  const later = { id: "b", status: "approved" as const, gameSlug: "root", gameName: "루트",
    pickupDate: "2027-02-01", returnDate: "2027-02-03" };
  const earlier = { ...later, id: "a", pickupDate: "2027-01-04", returnDate: "2027-01-05" };
  const other = { ...later, id: "c", gameSlug: "tichu", gameName: "티츄" };
  const result = rentalsByGame([later, other, earlier]);
  assert.deepEqual(result.get("root"), [earlier, later]);
  assert.deepEqual(result.get("tichu"), [other]);
  assert.equal(result.has("take-time"), false);
});
