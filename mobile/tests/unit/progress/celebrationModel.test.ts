import {
  localDayNumber,
  resolveSessionCelebration,
  type SessionResult,
} from "../../../src/core/progress/celebrationModel";
import { resolveOliveSize } from "../../../src/theme/layout";

const result = (overrides: Partial<SessionResult> = {}): SessionResult => ({
  finishedChapterWords: false,
  todayXp: 20,
  sessionXp: 10,
  dailyGoalXp: 60,
  dayNumber: 0,
  sessionEndSeq: 1,
  ...overrides,
});
const timelineOf = (overrides: Partial<SessionResult>) =>
  resolveSessionCelebration(result(overrides)).timeline;

describe("resolveSessionCelebration", () => {
  test("small variants take turns, never repeat back to back, and shift per day", () => {
    const day = (dayNumber: number) =>
      [1, 2, 3, 4].map((sessionEndSeq) => timelineOf({ dayNumber, sessionEndSeq }));
    expect(day(0)).toEqual(["wave", "hop", "sway", "wave"]);
    expect(day(1)).toEqual(["hop", "sway", "wave", "hop"]);
  });

  test.each([
    ["crosses the goal", { todayXp: 65, sessionXp: 10 }, "leap"],
    ["lands exactly on the goal", { todayXp: 60, sessionXp: 10 }, "leap"],
    ["starts at the goal", { todayXp: 70, sessionXp: 10 }, "wave"],
    ["starts past the goal", { todayXp: 90, sessionXp: 10 }, "wave"],
    ["stays below the goal", { todayXp: 59, sessionXp: 10 }, "wave"],
    ["runs over midnight and reaches the new goal", { todayXp: 60, sessionXp: 80 }, "leap"],
    ["replays a story for 0 XP", { todayXp: 60, sessionXp: 0 }, "wave"],
    ["has no goal", { todayXp: 10, dailyGoalXp: 0 }, "wave"],
  ] as const)("a session that %s", (_label, overrides, expected) => {
    expect(timelineOf(overrides)).toBe(expected);
  });

  test("the last new words of a chapter leap without the daily goal", () => {
    expect(timelineOf({ finishedChapterWords: true })).toBe("leap");
  });

  test("the bar starts at the progress from before the session", () => {
    expect(resolveSessionCelebration(result({ todayXp: 45, sessionXp: 15 })).fromPct).toBe(50);
    expect(resolveSessionCelebration(result({ todayXp: 10, sessionXp: 40 })).fromPct).toBe(0);
    expect(resolveSessionCelebration(result({ todayXp: 90, sessionXp: 10 })).fromPct).toBe(100);
  });
});

test("the day number grows by one at local midnight", () => {
  const evening = localDayNumber(new Date(2026, 2, 28, 23, 59));
  expect(localDayNumber(new Date(2026, 2, 29, 0, 0))).toBe(evening + 1);
  expect(localDayNumber(new Date(2026, 2, 30, 0, 0))).toBe(evening + 2);
});

test.each([
  [844, 1, 144],
  [780, 1.3, 144],
  [779, 1, 120],
  [700, 1, 120],
  [699, 1, 96],
  [844, 1.31, 96],
])("a window %i high with font scale %d gets an olive of %i px", (height, fontScale, size) => {
  expect(resolveOliveSize(height, fontScale)).toBe(size);
});
