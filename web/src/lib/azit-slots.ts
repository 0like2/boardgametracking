import { addDays, blockedIntervals, overlaps, toKstIso, type AvailabilityBooking } from "./azit.ts";

const TEN_MINUTES = 10;
const DAY_MINUTES = 24 * 60;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
const STATUSES = new Set<AvailabilityBooking["status"]>(["pending", "approved", "declined", "done"]);

export type BookingRange = {
  startAt: string;
  endAt: string;
  endDate: string;
  endTime: string;
};

export type StoredReceipt = AvailabilityBooking & { notified: boolean };

export function parseStoredReceipt(raw: string | null): StoredReceipt | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    if (!value || Array.isArray(value) || typeof value !== "object") return null;
    const { id, start_at: startAt, end_at: endAt, status, notified } = value;
    if (typeof id !== "string" || !UUID_RE.test(id) || !validTimestamp(startAt) || !validTimestamp(endAt)) return null;
    if (typeof status !== "string" || !STATUSES.has(status as AvailabilityBooking["status"])) return null;
    const duration = Date.parse(endAt) - Date.parse(startAt);
    if (duration <= 0 || duration > DAY_MINUTES * 60_000) return null;
    if (notified !== undefined && typeof notified !== "boolean") return null;
    return { id, start_at: startAt, end_at: endAt, status: status as AvailabilityBooking["status"], notified: notified === true };
  } catch {
    return null;
  }
}

export function serializeReceipt(receipt: AvailabilityBooking, notified: boolean): string {
  return JSON.stringify({
    id: receipt.id,
    start_at: receipt.start_at,
    end_at: receipt.end_at,
    status: receipt.status,
    notified,
  });
}

export function bookingRange(date: string, startTime: string, durationMinutes: number): BookingRange {
  const match = /^(\d{2}):(\d{2})$/.exec(startTime);
  if (!match || durationMinutes < TEN_MINUTES || durationMinutes > DAY_MINUTES || durationMinutes % TEN_MINUTES !== 0) {
    throw new RangeError("예약 시간은 10분 단위로 최대 24시간까지 선택할 수 있습니다.");
  }
  const startMinutes = Number(match[1]) * 60 + Number(match[2]);
  if (Number(match[1]) > 23 || Number(match[2]) > 59 || startMinutes % TEN_MINUTES !== 0) {
    throw new RangeError("예약 시작 시간은 10분 단위여야 합니다.");
  }
  const total = startMinutes + durationMinutes;
  const endDate = addDays(date, Math.floor(total / DAY_MINUTES));
  const endMinutes = total % DAY_MINUTES;
  const endTime = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;
  return { startAt: toKstIso(date, startTime), endAt: toKstIso(endDate, endTime), endDate, endTime };
}

export function availableStartTimes({ date, durationMinutes, now, bookings }: {
  date: string;
  durationMinutes: number;
  now: string;
  bookings: AvailabilityBooking[];
}): string[] {
  if (durationMinutes < TEN_MINUTES || durationMinutes > DAY_MINUTES || durationMinutes % TEN_MINUTES !== 0) return [];
  const nowMs = Date.parse(now);
  if (!Number.isFinite(nowMs)) return [];
  const active = bookings.filter((booking) => booking.status === "pending" || booking.status === "approved");
  return Array.from({ length: DAY_MINUTES / TEN_MINUTES }, (_, index) => {
    const minutes = index * TEN_MINUTES;
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  }).filter((startTime) => {
    const range = bookingRange(date, startTime, durationMinutes);
    if (Date.parse(range.startAt) <= nowMs) return false;
    const blocked = [date, ...(range.endDate === date ? [] : [range.endDate])].flatMap(blockedIntervals);
    return ![...blocked, ...active].some((interval) => overlaps(range.startAt, range.endAt, interval.start_at, interval.end_at));
  });
}

function validTimestamp(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = ISO_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] ?? 0);
  const check = new Date(Date.UTC(year, month - 1, day));
  return check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day
    && hour <= 23 && minute <= 59 && second <= 59 && Number.isFinite(Date.parse(value));
}
