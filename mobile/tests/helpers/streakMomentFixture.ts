import type { StreakMoment } from "../../src/features/streak-moment/model/streakMomentModel";

/** Third day of a young streak, earned; override what a test is about. */
export function makeStreakMoment(overrides: Partial<StreakMoment> = {}): StreakMoment {
  return {
    kind: "daily",
    currentStreak: 3,
    restDays: 0,
    restDayEarnedToday: false,
    coveredDates: [],
    lastActiveDateIso: "2027-01-20",
    todayIso: "2027-01-20",
    isEarned: true,
    ...overrides,
  };
}

export const FIRST_DAY = { kind: "first", currentStreak: 1 } as const;
export const WEEK = { kind: "milestone", currentStreak: 7, restDays: 1 } as const;
export const YEAR = { kind: "milestone", currentStreak: 365, restDays: 2 } as const;
