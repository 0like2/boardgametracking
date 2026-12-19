import type { ShelfLocation } from "./shelf";

export function shelfCode({ bookcase, row }: ShelfLocation) {
  if (!/^[ABC]$/.test(bookcase)) return "";
  return bookcase === "A" && row === 4 ? "AF" : bookcase + row;
}

export function shelfLabel(location: ShelfLocation) {
  const { bookcase, row, slot } = location;
  if (shelfCode(location) === "AF") return ["A 책장", "냉장고 위", slot].filter(Boolean).join(" · ");
  return [bookcase.endsWith("책장") ? bookcase : bookcase + " 책장", row === 0 ? "맨 위" : row + "단", slot].filter(Boolean).join(" · ");
}

const order = new Intl.Collator("ko", { numeric: true });
const sides = ["왼쪽", "가운데", "오른쪽"];
export function compareLocations(a?: ShelfLocation, b?: ShelfLocation) {
  if (!a || !b) return Number(!a) - Number(!b);
  return order.compare(a.bookcase, b.bookcase) || a.row - b.row ||
    sides.indexOf(a.slot) - sides.indexOf(b.slot) || order.compare(a.slot, b.slot);
}
