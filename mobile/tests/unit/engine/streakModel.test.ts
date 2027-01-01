import { deriveStreak } from "../../../src/engine/streakModel";

/** Every date of March 2026 from day `from` up to and including day `to`. */
function march(from: number, to = from): string[] {
  return Array.from({ length: to - from + 1 }, (_, i) => isoFromDay(2026, 3, from + i));
}

function isoFromDay(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}

/** The rule before rest days existed: the length of the last unbroken block of days. */
function legacyStreak(daysAsc: readonly number[], today: number): { current: number; max: number } {
  let run = 0;
  let max = 0;
  daysAsc.forEach((day, i) => {
    run = i > 0 && day === daysAsc[i - 1] + 1 ? run + 1 : 1;
    max = Math.max(max, run);
  });
  const last = daysAsc[daysAsc.length - 1];
  return { current: last !== undefined && last >= today - 1 ? run : 0, max };
}

describe("deriveStreak", () => {
  test.each([
    ["no history", [], "2026-03-10", 0, 0, 0],
    ["only today", march(10), "2026-03-10", 1, 1, 0],
    ["not practised yet today", march(8, 9), "2026-03-10", 2, 2, 0],
    ["four days save nothing", march(1, 4), "2026-03-04", 4, 4, 0],
    ["the fifth day saves a rest day", march(1, 5), "2026-03-05", 5, 5, 1],
    ["at most two rest days", march(1, 15), "2026-03-15", 15, 15, 2],
    ["a missed day is covered at once", march(1, 5), "2026-03-07", 5, 5, 0],
    ["and stays covered after practice", [...march(1, 5), ...march(7)], "2026-03-07", 6, 6, 0],
    ["two missed days, one rest day", march(1, 5), "2026-03-08", 0, 5, 0],
    ["two missed days, two rest days", march(1, 10), "2026-03-13", 10, 10, 0],
    ["three missed days, two rest days", march(1, 10), "2026-03-14", 0, 10, 0],
    ["a missed day without a rest day", [...march(1, 4), ...march(6)], "2026-03-06", 1, 4, 0],
    ["saves again after use", [...march(1, 10), ...march(12, 16)], "2026-03-16", 15, 15, 2],
    ["a restart also clears the savings", [...march(1, 5), ...march(9)], "2026-03-09", 1, 5, 0],
  ])("%s", (_name, days, today, currentStreak, longestStreak, restDays) => {
    expect(deriveStreak(days, today)).toMatchObject({ currentStreak, longestStreak, restDays });
  });

  test("tells practising today apart from keeping the streak", () => {
    expect(deriveStreak(march(8, 10), "2026-03-10").practicedToday).toBe(true);
    expect(deriveStreak(march(8, 9), "2026-03-10").practicedToday).toBe(false);
  });

  test.each([
    ["the fifth day", march(1, 5), "2026-03-05", true],
    ["the day after", march(1, 6), "2026-03-06", false],
    ["the fifth day, before practice on the sixth", march(1, 5), "2026-03-06", false],
    ["the tenth day", march(1, 10), "2026-03-10", true],
    ["the fifteenth day with two already saved", march(1, 15), "2026-03-15", false],
    ["the fifteenth day after using both", [...march(1, 10), ...march(13, 17)], "2026-03-17", true],
  ])("a rest day earned today: %s", (_name, days, today, expected) => {
    expect(deriveStreak(days, today).restDayEarnedToday).toBe(expected);
  });

  test("lists the covered dates of the current streak only", () => {
    expect(deriveStreak(march(1, 10), "2026-03-13").coveredDates).toEqual([
      "2026-03-11",
      "2026-03-12",
    ]);
    const restarted = [...march(1, 5), ...march(7), ...march(20)];
    expect(deriveStreak(restarted, "2026-03-20").coveredDates).toEqual([]);
    expect(deriveStreak(march(1, 5), "2026-03-20").coveredDates).toEqual([]);
  });

  test("crosses the end of a month, a leap day and both clock changes", () => {
    const leap = ["2028-02-27", "2028-02-28", "2028-02-29", "2028-03-01"];
    expect(deriveStreak(leap, "2028-03-01").currentStreak).toBe(4);
    expect(deriveStreak(march(28, 31), "2026-03-31").currentStreak).toBe(4);
    const autumn = ["2026-10-24", "2026-10-25", "2026-10-26"];
    expect(deriveStreak(autumn, "2026-10-26").currentStreak).toBe(3);
  });

  test("accepts tomorrow after a trip west, without calling today missed", () => {
    const afterTrip = [...march(1, 5), ...march(7)];
    expect(deriveStreak(afterTrip, "2026-03-06")).toMatchObject({
      currentStreak: 6,
      restDays: 1,
      practicedToday: false,
      lastActiveDateIso: "2026-03-07",
      coveredDates: [],
    });
  });

  test("ignores days from a wrong clock and unreadable dates", () => {
    const days = ["", "nonsense", "2026-02-31", ...march(1, 3), "2030-01-01"];
    expect(deriveStreak(days, "2026-03-03")).toMatchObject({
      currentStreak: 3,
      longestStreak: 3,
      lastActiveDateIso: "2026-03-03",
    });
  });

  test("never shrinks an existing streak and never drops when a day is added", () => {
    let seed = 20261230;
    const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let round = 0; round < 1500; round += 1) {
      const today = 40;
      const density = random();
      const days = Array.from({ length: today + 1 }, (_, day) => day).filter(
        () => random() < density
      );
      const toIso = (day: number) => isoFromDay(2026, 3, day + 1);
      const result = deriveStreak(days.map(toIso), toIso(today));
      const legacy = legacyStreak(days, today);
      expect(result.currentStreak).toBeGreaterThanOrEqual(legacy.current);
      expect(result.longestStreak).toBeGreaterThanOrEqual(legacy.max);

      const extra = Math.floor(random() * (today + 1));
      const more = Array.from(new Set([...days, extra])).sort((a, b) => a - b);
      const after = deriveStreak(more.map(toIso), toIso(today));
      expect(after.currentStreak).toBeGreaterThanOrEqual(result.currentStreak);
    }
  });
});
