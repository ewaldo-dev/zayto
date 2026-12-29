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

function formatClockHm(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Formats a local backup timestamp as a short, DST- and locale-safe Dutch relative label.
 */
export function formatBackupTimestampRelative(
  timestampMs: number,
  nowMs: number = Date.now()
): string {
  if (!Number.isFinite(timestampMs) || !Number.isFinite(nowMs)) {
    return "";
  }
  const date = new Date(timestampMs);
  const now = new Date(nowMs);
  const time = formatClockHm(date);

  if (isSameCalendarDay(date, now)) {
    return `vandaag ${time}`;
  }

  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (isSameCalendarDay(date, yesterday)) {
    return `gisteren ${time}`;
  }

  const monthName = SHORT_DUTCH_MONTHS[date.getMonth()];
  if (date.getFullYear() === now.getFullYear()) {
    return `${date.getDate()} ${monthName} ${time}`;
  }

  return `${date.getDate()} ${monthName} ${date.getFullYear()} ${time}`;
}
