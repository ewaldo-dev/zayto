import { formatBackupTimestampRelative } from "../../../src/features/settings/model/backupTimestampFormatter";

describe("formatBackupTimestampRelative", () => {
  test("formats same local calendar day as 'vandaag HH:mm'", () => {
    const now = new Date(2026, 11, 29, 14, 30, 0).getTime();
    const earlierToday = new Date(2026, 11, 29, 0, 5, 0).getTime();
    expect(formatBackupTimestampRelative(earlierToday, now)).toBe("vandaag 00:05");
  });

  test("formats previous local calendar day as 'gisteren HH:mm' including across midnight", () => {
    const justAfterMidnight = new Date(2026, 11, 29, 0, 2, 0).getTime();
    const justBeforeMidnight = new Date(2026, 11, 28, 23, 59, 0).getTime();
    expect(formatBackupTimestampRelative(justBeforeMidnight, justAfterMidnight)).toBe(
      "gisteren 23:59"
    );
  });

  test("formats previous day correctly across year boundary (31 dec -> 1 jan)", () => {
    const newYearsDay = new Date(2027, 0, 1, 9, 15, 0).getTime();
    const newYearsEve = new Date(2026, 11, 31, 21, 14, 0).getTime();
    expect(formatBackupTimestampRelative(newYearsEve, newYearsDay)).toBe("gisteren 21:14");
  });

  test("formats previous day using calendar days rather than 24h subtraction across DST", () => {
    const afterSpringForward = new Date(2026, 2, 29, 10, 0, 0).getTime();
    const dayBeforeSpringForward = new Date(2026, 2, 28, 23, 30, 0).getTime();
    expect(formatBackupTimestampRelative(dayBeforeSpringForward, afterSpringForward)).toBe(
      "gisteren 23:30"
    );

    const afterFallBack = new Date(2026, 9, 25, 10, 0, 0).getTime();
    const dayBeforeFallBack = new Date(2026, 9, 24, 0, 10, 0).getTime();
    expect(formatBackupTimestampRelative(dayBeforeFallBack, afterFallBack)).toBe("gisteren 00:10");
  });

  test("formats older dates in the same year with short Dutch month name without period", () => {
    const now = new Date(2026, 11, 29, 12, 0, 0).getTime();
    const earlierInYear = new Date(2026, 11, 27, 0, 57, 0).getTime();
    expect(formatBackupTimestampRelative(earlierInYear, now)).toBe("27 dec 00:57");

    const marchDate = new Date(2026, 2, 5, 8, 9, 0).getTime();
    expect(formatBackupTimestampRelative(marchDate, now)).toBe("5 mrt 08:09");
  });

  test("includes year when timestamp is from a different calendar year", () => {
    const now = new Date(2026, 11, 29, 12, 0, 0).getTime();
    const lastYear = new Date(2025, 11, 27, 0, 57, 0).getTime();
    expect(formatBackupTimestampRelative(lastYear, now)).toBe("27 dec 2025 00:57");
  });
});
