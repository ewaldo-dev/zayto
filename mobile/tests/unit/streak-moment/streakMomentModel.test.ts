import { deriveStreak } from "../../../src/engine/streakModel";
import {
  buildStreakWeek,
  formatStreakCaptionNl,
  formatStreakHeadingNl,
  formatStreakWeekNl,
  isStreakMomentDue,
  resolveMomentKind,
  resolveNumberRoll,
  resolveStreakMessageNl,
  type StreakMomentKind,
} from "../../../src/features/streak-moment/model/streakMomentModel";

const TODAY = "2027-01-20";
const NOW = new Date(2027, 0, 20, 18, 0).getTime();
const MINUTE = 60_000;

/** `count` dates in a row, the last one `endIso`. */
function datesUntil(endIso: string, count: number): string[] {
  const end = Date.parse(`${endIso}T00:00:00Z`);
  return Array.from({ length: count }, (_, index) =>
    new Date(end - (count - 1 - index) * 86_400_000).toISOString().slice(0, 10)
  );
}

const weekOf = (activeDates: string[], todayIso: string) =>
  buildStreakWeek({ ...deriveStreak(activeDates, todayIso), todayIso });

describe("isStreakMomentDue", () => {
  const due: Parameters<typeof isStreakMomentDue>[0] = {
    armed: true,
    earned: true,
    practicedToday: true,
    todayXp: 10,
    todayReviews: 2,
    lastShownIso: null,
    todayIso: TODAY,
    lastReviewPromptAtMs: null,
    nowMs: NOW,
  };

  test("is due after the first practice of the day", () => {
    expect(isStreakMomentDue(due)).toBe(true);
  });

  test.each<[string, Partial<typeof due>, boolean]>([
    ["no practice session ended", { armed: false }, false],
    ["today does not count for the streak", { practicedToday: false }, false],
    [
      "a finished round with only wrong answers",
      { earned: false, todayXp: 0, todayReviews: 0 },
      false,
    ],
    ["an earned round without XP", { todayXp: 0, todayReviews: 0 }, true],
    ["a weak round with XP", { earned: false, todayReviews: 0 }, true],
    ["only correct retries", { earned: false, todayXp: 0, todayReviews: 1 }, true],
  ])("%s: %s", (_name, change, expected) => {
    expect(isStreakMomentDue({ ...due, ...change })).toBe(expected);
  });

  test.each([
    ["yesterday", "2027-01-19", true],
    ["today", "2027-01-20", false],
    ["tomorrow, after a trip west", "2027-01-21", false],
    ["further ahead, from a wrong clock", "2027-01-22", true],
    ["next year", "2028-01-20", true],
  ])("last shown %s", (_name, lastShownIso, expected) => {
    expect(isStreakMomentDue({ ...due, lastShownIso })).toBe(expected);
  });

  test("tomorrow is recognised across the end of a year", () => {
    const newYearsEve = { ...due, todayIso: "2026-12-31" };
    expect(isStreakMomentDue({ ...newYearsEve, lastShownIso: "2027-01-01" })).toBe(false);
    expect(isStreakMomentDue({ ...newYearsEve, lastShownIso: "2027-01-02" })).toBe(true);
  });

  test.each([
    [9 * MINUTE, false],
    [10 * MINUTE, true],
    // The clock ran ahead back then, so the time says nothing about now.
    [-60 * MINUTE, true],
  ])("a store review %i ms ago", (agoMs, expected) => {
    expect(isStreakMomentDue({ ...due, lastReviewPromptAtMs: NOW - agoMs })).toBe(expected);
  });
});

describe("resolveMomentKind", () => {
  test.each<[number, number, StreakMomentKind]>([
    [1, 1, "first"],
    [1, 2, "return"],
    [1, 300, "return"],
    [2, 2, "daily"],
    [6, 6, "daily"],
    [7, 7, "milestone"],
    [8, 8, "daily"],
    [14, 14, "milestone"],
    [30, 90, "milestone"],
    [50, 50, "milestone"],
    [100, 100, "milestone"],
    [200, 200, "milestone"],
    [300, 300, "daily"],
    [365, 365, "milestone"],
    [366, 366, "daily"],
    [400, 400, "daily"],
    [730, 730, "milestone"],
    [1095, 1095, "milestone"],
  ])("streak %i of %i active days is %s", (currentStreak, activeLearningDays, expected) => {
    expect(resolveMomentKind({ currentStreak, activeLearningDays })).toBe(expected);
  });
});

describe("the number", () => {
  test.each<[StreakMomentKind, number, { from: number; to: number }]>([
    ["first", 1, { from: 0, to: 1 }],
    ["daily", 2, { from: 1, to: 2 }],
    ["milestone", 100, { from: 99, to: 100 }],
    // After a break the learner never sees the number fall or count up from zero.
    ["return", 1, { from: 1, to: 1 }],
  ])("%s %i rolls %j", (kind, currentStreak, expected) => {
    expect(resolveNumberRoll(kind, currentStreak)).toEqual(expected);
  });

  test.each<StreakMomentKind>(["first", "daily", "return", "milestone"])(
    "%s never starts below zero, whatever the streak",
    (kind) => {
      expect(resolveNumberRoll(kind, 0)).toEqual({ from: 0, to: 0 });
    }
  );

  test.each([
    [1, "dag in je reeks", "Reeks van 1 dag"],
    [2, "dagen in je reeks", "Reeks van 2 dagen"],
    [365, "dagen in je reeks", "Reeks van 365 dagen"],
  ])("%i: %s, %s", (days, caption, heading) => {
    expect(formatStreakCaptionNl(days)).toBe(caption);
    expect(formatStreakHeadingNl(days)).toBe(heading);
  });
});

describe("buildStreakWeek", () => {
  test.each([1, 3, 6])("day %i starts at the streak and fills up with coming days", (days) => {
    const week = weekOf(datesUntil(TODAY, days), TODAY);
    expect(week).toHaveLength(7);
    expect(week[0].dateIso).toBe(datesUntil(TODAY, days)[0]);
    expect(week.map(({ status }) => status)).toEqual([
      ...Array(days).fill("practiced"),
      ...Array(7 - days).fill("upcoming"),
    ]);
    expect(week.findIndex(({ isToday }) => isToday)).toBe(days - 1);
  });

  test.each([7, 8, 365, 1000])("day %i shows seven practised days that end today", (days) => {
    const week = weekOf(datesUntil(TODAY, days), TODAY);
    expect(week.map(({ dateIso }) => dateIso)).toEqual(datesUntil(TODAY, 7));
    expect(week.every(({ status }) => status === "practiced")).toBe(true);
    expect(week.map(({ isToday }) => isToday)).toEqual([...Array(6).fill(false), true]);
  });

  test("a rest day keeps its place inside the first week", () => {
    const week = weekOf([...datesUntil("2027-01-18", 5), TODAY], TODAY);
    expect(week.map(({ status }) => status)).toEqual([
      ...Array(5).fill("practiced"),
      "rest",
      "practiced",
    ]);
    expect(week[6]).toMatchObject({ dateIso: TODAY, isToday: true });
  });

  test("a rest day on the edge of the last seven days stays, one day later it is gone", () => {
    const dates = [...datesUntil("2027-01-13", 5), ...datesUntil("2027-01-21", 7)];
    expect(weekOf(dates.slice(0, -1), TODAY)[0]).toEqual({
      dateIso: "2027-01-14",
      status: "rest",
      isToday: false,
    });
    expect(weekOf(dates, "2027-01-21").some(({ status }) => status === "rest")).toBe(false);
  });

  test("days before a broken streak never appear", () => {
    const week = weekOf(["2027-01-10", "2027-01-11", TODAY], TODAY);
    expect(week[0]).toEqual({ dateIso: TODAY, status: "practiced", isToday: true });
  });

  test.each([
    ["the end of a year", "2027-01-02"],
    ["the start of summer time", "2027-03-30"],
    ["the end of summer time", "2026-11-02"],
    ["a leap day", "2028-03-02"],
  ])("%s neither skips nor repeats a date", (_name, todayIso) => {
    const week = weekOf(datesUntil(todayIso, 20), todayIso);
    expect(week.map(({ dateIso }) => dateIso)).toEqual(datesUntil(todayIso, 7));
  });

  test("still ends today when tomorrow is already active after a trip west", () => {
    const week = weekOf(datesUntil("2027-01-21", 12), TODAY);
    expect(week.map(({ dateIso }) => dateIso)).toEqual(datesUntil(TODAY, 7));
    expect(week[6]).toMatchObject({ status: "practiced", isToday: true });
  });

  test("a short streak with tomorrow active marks exactly one day as today", () => {
    const week = weekOf([TODAY, "2027-01-21"], TODAY);
    expect(week.filter(({ isToday }) => isToday)).toEqual([
      { dateIso: TODAY, status: "practiced", isToday: true },
    ]);
    expect(week).toHaveLength(7);
  });
});

describe("formatStreakWeekNl", () => {
  test.each<[string, string[], string]>([
    ["day 1", [TODAY], "Deze 7 dagen: 1 geoefend, 6 komen nog"],
    ["day 6", datesUntil(TODAY, 6), "Deze 7 dagen: 6 geoefend, 1 komt nog"],
    ["day 7", datesUntil(TODAY, 7), "Laatste 7 dagen: 7 geoefend"],
    [
      "a rest day",
      [...datesUntil("2027-01-18", 9), TODAY],
      "Laatste 7 dagen: 6 geoefend, 1 rustdag",
    ],
    [
      "two rest days",
      [...datesUntil("2027-01-17", 10), TODAY],
      "Laatste 7 dagen: 5 geoefend, 2 rustdagen",
    ],
  ])("%s", (_name, dates, expected) => {
    const text = formatStreakWeekNl(weekOf(dates, TODAY));
    expect(text).toBe(expected);
    const counts = text.split(": ")[1].match(/\d+/g) ?? [];
    expect(counts.reduce((sum, count) => sum + Number(count), 0)).toBe(7);
  });
});

describe("resolveStreakMessageNl", () => {
  const message = (activeDates: string[], kind: StreakMomentKind) =>
    resolveStreakMessageNl({ ...deriveStreak(activeDates, TODAY), kind, todayIso: TODAY });

  test.each<[string, string[], StreakMomentKind, string]>([
    ["day 1", [TODAY], "first", "Je reeks is begonnen. Eén goed antwoord per dag is genoeg."],
    [
      "after a break",
      ["2027-01-02", TODAY],
      "return",
      "Fijn dat je er weer bent. Je tak groeit verder.",
    ],
    [
      "one rest day",
      [...datesUntil("2027-01-18", 5), TODAY],
      "daily",
      "Gisteren was een rustdag. Je reeks loopt door.",
    ],
    [
      "two rest days",
      [...datesUntil("2027-01-17", 10), TODAY],
      "daily",
      "Je had 2 rustdagen. Je reeks loopt door.",
    ],
    ["a week", datesUntil(TODAY, 7), "milestone", "7 oefendagen. Een hele week Surayt."],
    ["a year", datesUntil(TODAY, 365), "milestone", "365 oefendagen. Een heel jaar Surayt."],
    [
      "day 2",
      datesUntil(TODAY, 2),
      "daily",
      "Nog 3 oefendagen tot je volgende rustdag.",
    ],
    ["day 4", datesUntil(TODAY, 4), "daily", "Nog 1 oefendag tot je volgende rustdag."],
    ["a rest day earned", datesUntil(TODAY, 5), "daily", "Je hebt een rustdag verdiend."],
    ["the second one earned", datesUntil(TODAY, 10), "daily", "Je hebt een rustdag verdiend."],
    ["one saved", datesUntil(TODAY, 6), "daily", "Nog 4 oefendagen tot je volgende rustdag."],
    ["two saved", datesUntil(TODAY, 12), "daily", "Nog 2 oefendagen tot 14."],
    ["two saved, a fifth day", datesUntil(TODAY, 15), "daily", "Nog 15 oefendagen tot 30."],
    ["one day before a milestone", datesUntil(TODAY, 49), "daily", "Nog 1 oefendag tot 50."],
    ["past the last round number", datesUntil(TODAY, 201), "daily", "Nog 164 oefendagen tot 365."],
    ["past a year", datesUntil(TODAY, 366), "daily", "Nog 364 oefendagen tot 730."],
  ])("%s", (_name, dates, kind, expected) => {
    expect(message(dates, kind)).toBe(expected);
  });

  test("a rest day further back is no news any more", () => {
    const dates = [...datesUntil("2027-01-17", 5), ...datesUntil(TODAY, 2)];
    expect(message(dates, "daily")).toBe("Nog 3 oefendagen tot je volgende rustdag.");
  });

  test("two ordinary days in a row never say the same", () => {
    for (let count = 2; count <= 60; count += 1) {
      const [day, next] = [count, count + 1].map((days) => message(datesUntil(TODAY, days), "daily"));
      expect(next).not.toBe(day);
    }
  });

  test("no situation speaks of loss, pressure, or a broken streak", () => {
    const days = [1, 2, 4, 5, 7, 9, 10, 14, 30, 50, 100, 200, 365, 730];
    for (const count of days) {
      const dates = datesUntil(TODAY, count);
      for (const kind of ["first", "return", "milestone", "daily"] as const) {
        const text = message(dates, kind);
        expect(text.length).toBeGreaterThan(10);
        expect(text).not.toMatch(/verlies|verlor|kwijt|gebroken|verbroken|mis niet|helaas|moet|!/i);
        expect(text).not.toMatch(/[\u00B7\u2014]/);
      }
      if (count >= 7) expect(message(dates, "milestone")).toMatch(`${count} oefendagen.`);
    }
  });
});
