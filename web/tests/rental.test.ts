import assert from "node:assert/strict";
import test from "node:test";

import { kstDateString, rentalAdminUpdate, validRentalDates } from "../src/lib/rental.ts";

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
