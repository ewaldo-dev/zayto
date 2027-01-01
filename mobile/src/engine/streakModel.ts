const DAY_MS = 86_400_000;

export const PRACTICE_DAYS_PER_REST_DAY = 5;
export const MAX_REST_DAYS = 2;

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  /** Saved rest days that will cover the next missed days on their own. */
  restDays: number;
  /** Today is a fifth day and there was still room to save a rest day. */
  restDayEarnedToday: boolean;
  practicedToday: boolean;
  /** Missed days inside the current streak that a rest day covered, oldest first. */
  coveredDates: string[];
  lastActiveDateIso: string | null;
}

export function toIsoDate(dayNumber: number): string {
  return new Date(dayNumber * DAY_MS).toISOString().slice(0, 10);
}

/** Counts calendar days, so days of 23 or 25 hours never repeat a date. Null for no real date. */
export function toDayNumber(dateIso: string): number | null {
  const [year, month, day] = dateIso.split("-").map(Number);
  const dayNumber = Date.UTC(year, month - 1, day) / DAY_MS;
  return Number.isFinite(dayNumber) && toIsoDate(dayNumber) === dateIso ? dayNumber : null;
}

/**
 * Derives the streak and its rest days from the practised dates (oldest first). Nothing is stored,
 * so a restart, a restore, or a second call can never earn or spend a rest day twice.
 *
 * Every fifth practised day of a streak saves a rest day. A gap is covered completely or not at
 * all. The newest date may be tomorrow: after a trip west the local day starts over. Later dates
 * only come from a wrong device clock and are skipped.
 */
export function deriveStreak(activeDatesAsc: readonly string[], todayIso: string): StreakSummary {
  const today = toDayNumber(todayIso) ?? 0;
  let streak = 0;
  let longestStreak = 0;
  let restDays = 0;
  let restDayEarnedToday = false;
  let coveredDates: string[] = [];
  let practicedToday = false;
  let lastActive: number | null = null;

  /** Today is not over, so it never counts as missed. */
  const settleMissedDaysBefore = (nextDay: number): void => {
    if (lastActive === null) return;
    const missed = Math.max(0, Math.min(nextDay, today) - lastActive - 1);
    if (missed > restDays) {
      streak = 0;
      restDays = 0;
      coveredDates = [];
      return;
    }
    restDays -= missed;
    for (let i = 1; i <= missed; i += 1) coveredDates.push(toIsoDate(lastActive + i));
  };

  for (const dateIso of activeDatesAsc) {
    const day = toDayNumber(dateIso);
    if (day === null || day > today + 1) continue;
    settleMissedDaysBefore(day);
    streak += 1;
    if (streak % PRACTICE_DAYS_PER_REST_DAY === 0 && restDays < MAX_REST_DAYS) {
      restDays += 1;
      if (day === today) restDayEarnedToday = true;
    }
    longestStreak = Math.max(longestStreak, streak);
    if (day === today) practicedToday = true;
    lastActive = day;
  }
  settleMissedDaysBefore(today);

  return {
    currentStreak: streak,
    longestStreak,
    restDays,
    restDayEarnedToday,
    practicedToday,
    coveredDates,
    lastActiveDateIso: lastActive === null ? null : toIsoDate(lastActive),
  };
}
