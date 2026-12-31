const SHORT_DUTCH_MONTHS = [
  "jan",
  "feb",
  "mrt",
  "apr",
  "mei",
  "jun",
  "jul",
  "aug",
  "sep",
  "okt",
  "nov",
  "dec",
] as const;

/** Local calendar day such as `14 dec`, independent of the device locale. */
export function formatDayMonthNl(date: Date): string {
  return `${date.getDate()} ${SHORT_DUTCH_MONTHS[date.getMonth()]}`;
}

/** Local calendar day such as `14 dec 2026`. */
export function formatShortDateNl(date: Date): string {
  return `${formatDayMonthNl(date)} ${date.getFullYear()}`;
}
