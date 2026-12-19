export const RENTAL_STATUSES = ["pending", "approved", "declined", "done"] as const;
export type RentalStatus = (typeof RENTAL_STATUSES)[number];

export type PublicRental = {
  id: string;
  gameSlug: string;
  gameName: string;
  pickupDate: string;
  returnDate: string;
  status: RentalStatus;
};

export function rentalsByGame(rentals: PublicRental[]) {
  const grouped = new Map<string, PublicRental[]>();
  for (const rental of rentals) {
    const rows = grouped.get(rental.gameSlug) ?? [];
    rows.push(rental);
    grouped.set(rental.gameSlug, rows);
  }
  for (const rows of grouped.values()) {
    rows.sort((a, b) => (a.pickupDate || "").localeCompare(b.pickupDate || ""));
  }
  return grouped;
}

export type AdminRental = PublicRental & {
  name: string;
  contact: string;
  note: string;
  createdAt: string;
};

export function kstDateString(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function validRentalDates(
  pickupDate: unknown,
  returnDate: unknown,
  now = new Date(),
): boolean {
  if (typeof pickupDate !== "string" || typeof returnDate !== "string") return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(pickupDate) || !/^\d{4}-\d{2}-\d{2}$/.test(returnDate)) {
    return false;
  }
  const pickup = Date.parse(`${pickupDate}T00:00:00Z`);
  const returned = Date.parse(`${returnDate}T00:00:00Z`);
  if (!Number.isFinite(pickup) || !Number.isFinite(returned)) return false;
  if (new Date(pickup).toISOString().slice(0, 10) !== pickupDate) return false;
  if (new Date(returned).toISOString().slice(0, 10) !== returnDate) return false;
  const today = kstDateString(now);
  return pickupDate >= today && returnDate >= pickupDate;
}

export function rentalAdminUpdate(body: unknown): { id: string; status: RentalStatus } | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const value = body as Record<string, unknown>;
  if (
    typeof value.id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.id) ||
    typeof value.status !== "string" ||
    !RENTAL_STATUSES.includes(value.status as RentalStatus)
  ) {
    return null;
  }
  return { id: value.id, status: value.status as RentalStatus };
}
