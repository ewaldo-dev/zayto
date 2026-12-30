/** Local calendar day as `YYYY-MM-DD`, the key format of `daily_activity`. */
export function toLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isSameLocalDay(firstMs: number, secondMs: number): boolean {
  return toLocalIsoDate(new Date(firstMs)) === toLocalIsoDate(new Date(secondMs));
}

/** Start of the local calendar day of `nowMs`, or of a day after it. */
export function getLocalMidnight(nowMs: number, daysLater = 0): number {
  const date = new Date(nowMs);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + daysLater).getTime();
}

/** Moves by calendar days, so days of 23 or 25 hours never repeat or skip a date. */
export function addLocalDays(fromMs: number, days: number): number {
  const date = new Date(fromMs);
  date.setDate(date.getDate() + days);
  return date.getTime();
}
