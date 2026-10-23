import assert from "node:assert/strict";
import test from "node:test";

import { availableStartTimes, bookingRange, parseStoredReceipt, serializeReceipt } from "../src/lib/azit-slots.ts";
import { toKstIso, type AvailabilityBooking } from "../src/lib/azit.ts";

const now = "2026-09-13T12:00:00+09:00";
const receipt = {
  id: "00000000-0000-4000-8000-000000000001",
  start_at: toKstIso("2026-09-16", "13:00"),
  end_at: toKstIso("2026-09-16", "16:00"),
  status: "pending" as const,
};

test("stored receipts validate boundaries and serialize only public receipt fields", () => {
  assert.deepEqual(parseStoredReceipt(serializeReceipt({ ...receipt, privateField: "secret" } as typeof receipt, true)), { ...receipt, notified: true });
  assert.deepEqual(Object.keys(JSON.parse(serializeReceipt(receipt, false))).sort(), ["end_at", "id", "notified", "start_at", "status"]);
  assert.deepEqual(parseStoredReceipt(JSON.stringify(receipt)), { ...receipt, notified: false });
  assert.equal(parseStoredReceipt("not json"), null);
  assert.equal(parseStoredReceipt(JSON.stringify({ ...receipt, id: "not-a-uuid" })), null);
  assert.equal(parseStoredReceipt(JSON.stringify({ ...receipt, start_at: "2026-02-30T13:00:00+09:00" })), null);
  assert.equal(parseStoredReceipt(JSON.stringify({ ...receipt, end_at: receipt.start_at })), null);
  assert.equal(parseStoredReceipt(JSON.stringify({ ...receipt, status: "unknown" })), null);
  assert.equal(parseStoredReceipt(JSON.stringify({ ...receipt, notified: "yes" })), null);
});

test("bookingRange derives cross-midnight end times in 10-minute increments", () => {
  assert.deepEqual(bookingRange("2026-09-16", "23:50", 20), {
    startAt: toKstIso("2026-09-16", "23:50"), endAt: toKstIso("2026-09-17", "00:10"), endDate: "2026-09-17", endTime: "00:10",
  });
  assert.equal(bookingRange("2026-09-16", "13:00", 1440).endAt, toKstIso("2026-09-17", "13:00"));
  assert.throws(() => bookingRange("2026-09-16", "13:05", 60));
  assert.throws(() => bookingRange("2026-09-16", "13:00", 1450));
});

test("selected duration removes starts that cross fixed blocked hours", () => {
  const slots = availableStartTimes({ date: "2026-09-14", durationMinutes: 120, now, bookings: [] });
  assert.equal(slots.includes("16:00"), true);
  assert.equal(slots.includes("16:10"), false);
  assert.equal(slots.includes("22:00"), true);
});

test("booking conflicts work across midnight and keep adjacent starts", () => {
  const bookings: AvailabilityBooking[] = [{ id: "booking", start_at: toKstIso("2026-09-17", "00:30"), end_at: toKstIso("2026-09-17", "01:30"), status: "approved" }];
  const slots = availableStartTimes({ date: "2026-09-16", durationMinutes: 120, now, bookings });
  assert.equal(slots.includes("22:30"), true);
  assert.equal(slots.includes("22:40"), false);
  assert.equal(slots.includes("23:00"), false);
});

test("past starts and active statuses fail closed while cancelled bookings do not block", () => {
  const pending: AvailabilityBooking = { id: "pending", start_at: toKstIso("2026-09-16", "15:00"), end_at: toKstIso("2026-09-16", "16:00"), status: "pending" };
  const declined: AvailabilityBooking = { ...pending, id: "declined", status: "declined" };
  const current = "2026-09-16T13:05:00+09:00";
  const withPending = availableStartTimes({ date: "2026-09-16", durationMinutes: 60, now: current, bookings: [pending] });
  assert.equal(withPending.includes("13:00"), false);
  assert.equal(withPending.includes("13:10"), true);
  assert.equal(withPending.includes("15:00"), false);
  const withDeclined = availableStartTimes({ date: "2026-09-16", durationMinutes: 60, now: current, bookings: [declined] });
  assert.equal(withDeclined.includes("15:00"), true);
});
