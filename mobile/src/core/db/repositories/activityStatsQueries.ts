import { and, asc, eq, gt, or, sql } from "drizzle-orm";
import { dailyActivity } from "../../../db/schema";
import { deriveStreak, StreakSummary } from "../../../engine/streakModel";
import { toLocalIsoDate } from "../../utils/localDate";
import type { SuraytDrizzleDb } from "./BaseRepository";

/**
 * Any XP, correct answer, or finished round makes a day active for streaks, reminders, and the
 * heatmap. Before ADR-026 `reviews_completed` also counted wrong answers; those days stay active.
 */
const ACTIVE_DAY_COUNTERS = ["xpEarned", "reviewsCompleted", "lessonsCompleted"] as const;

export const ACTIVE_DAY_WHERE = or(
  ...ACTIVE_DAY_COUNTERS.map((counter) => gt(dailyActivity[counter], 0))
);

export function isActiveDay(day: typeof dailyActivity.$inferSelect): boolean {
  return ACTIVE_DAY_COUNTERS.some((counter) => day[counter] > 0);
}

export interface TrackerStats extends StreakSummary {
  totalXp: number;
  todayXp: number;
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
 * Totals plus the streak derived from every active day. Rest days depend on the whole streak, so
 * the read cannot stop at the first gap.
 */
export function queryStatsSnapshot(db: SuraytDrizzleDb, todayIso: string): TrackerStats {
  const activeDays = db
    .select({ dateIso: dailyActivity.dateIso })
    .from(dailyActivity)
    .where(ACTIVE_DAY_WHERE)
    .orderBy(asc(dailyActivity.dateIso))
    .all();
  return {
    totalXp: readTotalXp(db),
    todayXp: readTodayXp(db, todayIso),
    ...deriveStreak(
      activeDays.map((row) => row.dateIso),
      todayIso
    ),
  };
}
