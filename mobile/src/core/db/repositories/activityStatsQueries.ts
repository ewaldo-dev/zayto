import { and, desc, eq, gt, lt, or, sql } from "drizzle-orm";
import { dailyActivity } from "../../../db/schema";
import { toLocalIsoDate } from "../../utils/localDate";
import type { SuraytDrizzleDb } from "./BaseRepository";

const STREAK_BATCH_SIZE = 60;

/** Any XP, answered item, or finished lesson makes a day active for streaks and reminders. */
export const ACTIVE_DAY_WHERE = or(
  gt(dailyActivity.xpEarned, 0),
  gt(dailyActivity.reviewsCompleted, 0),
  gt(dailyActivity.lessonsCompleted, 0)
);

export interface TrackerStats {
  totalXp: number;
  todayXp: number;
  currentStreak: number;
  longestStreak: number;
  lastActiveDateIso: string | null;
}

function addDaysIso(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalIsoDate(dt);
}

function readTotalXp(db: SuraytDrizzleDb): number {
  const row = db
    .select({ total: sql<number>`coalesce(sum(${dailyActivity.xpEarned}), 0)` })
    .from(dailyActivity)
    .get();
  return Number(row?.total ?? 0);
}

function readTodayXp(db: SuraytDrizzleDb, todayIso: string): number {
  const row = db
    .select({ xpEarned: dailyActivity.xpEarned })
    .from(dailyActivity)
    .where(eq(dailyActivity.dateIso, todayIso))
    .get();
  return row?.xpEarned ?? 0;
}

/** Counts active days, or only those after the local day of `after`. */
export function countActiveDays(db: SuraytDrizzleDb, after?: Date): number {
  const row = db
    .select({ count: sql<number>`count(*)` })
    .from(dailyActivity)
    .where(
      and(ACTIVE_DAY_WHERE, after ? gt(dailyActivity.dateIso, toLocalIsoDate(after)) : undefined)
    )
    .get();
  return Number(row?.count ?? 0);
}

/**
 * The newest practice day may be tomorrow: after a trip west the local day starts over. Later
 * days only come from a wrong device clock and are skipped, or they would block the streak.
 */
function readStreaks(
  db: SuraytDrizzleDb,
  todayIso: string,
  includeLongest: boolean
): { currentStreak: number; longestStreak: number; lastActiveDateIso: string | null } {
  const yesterdayIso = addDaysIso(todayIso, -1);

  let cursorIso = addDaysIso(todayIso, 2);
  let previousDate: string | null = null;
  let run = 0;
  let longestStreak = 0;
  let currentStreak = 0;
  let headConnected = false;
  let lastActiveDateIso: string | null = null;

  scan: for (;;) {
    const rows: { dateIso: string }[] = db
      .select({ dateIso: dailyActivity.dateIso })
      .from(dailyActivity)
      .where(and(ACTIVE_DAY_WHERE, lt(dailyActivity.dateIso, cursorIso)))
      .orderBy(desc(dailyActivity.dateIso))
      .limit(STREAK_BATCH_SIZE)
      .all();
    if (rows.length === 0) break;

    for (const row of rows) {
      if (previousDate === null) {
        lastActiveDateIso = row.dateIso;
        headConnected = row.dateIso >= yesterdayIso;
        if (headConnected) currentStreak = 1;
        run = 1;
      } else if (row.dateIso === addDaysIso(previousDate, -1)) {
        run += 1;
        if (headConnected) currentStreak += 1;
      } else {
        headConnected = false;
        run = 1;
      }

      if (run > longestStreak) longestStreak = run;
      previousDate = row.dateIso;

      if (!includeLongest && !headConnected) break scan;
    }

    if (rows.length < STREAK_BATCH_SIZE) break;
    cursorIso = rows[rows.length - 1].dateIso;
  }

  return { currentStreak, longestStreak, lastActiveDateIso };
}

/** Full stats snapshot including the longest streak across all history. */
export function queryStatsSnapshot(db: SuraytDrizzleDb, todayIso: string): TrackerStats {
  const streaks = readStreaks(db, todayIso, true);
  return {
    totalXp: readTotalXp(db),
    todayXp: readTodayXp(db, todayIso),
    currentStreak: streaks.currentStreak,
    longestStreak: streaks.longestStreak,
    lastActiveDateIso: streaks.lastActiveDateIso,
  };
}

/**
 * Cheap per-answer snapshot: stops scanning at the first gap after the active streak.
 * Longest streak is reported as the current streak so callers keep their stored maximum.
 */
export function queryQuickStats(db: SuraytDrizzleDb, todayIso: string): TrackerStats {
  const streaks = readStreaks(db, todayIso, false);
  return {
    totalXp: readTotalXp(db),
    todayXp: readTodayXp(db, todayIso),
    currentStreak: streaks.currentStreak,
    longestStreak: streaks.currentStreak,
    lastActiveDateIso: streaks.lastActiveDateIso,
  };
}
