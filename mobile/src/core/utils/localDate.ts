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
