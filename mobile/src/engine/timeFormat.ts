/**
 * Formats seconds as M:SS, clamping negative or non-finite values to 0:00.
 */
export function formatClockDuration(sec: number): string {
  const clamped = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;
}
