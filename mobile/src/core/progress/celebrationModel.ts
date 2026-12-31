import { formatDailyGoalProgressNl } from "./goalGradientModel";

export type SessionTimeline = "wave" | "hop" | "sway" | "leap";

const SMALL_TIMELINES = ["wave", "hop", "sway"] as const;
const MS_PER_DAY = 86_400_000;

export interface SessionResult {
  /** The last new words of a chapter were learned in this session. */
  finishedChapterWords: boolean;
  todayXp: number;
  sessionXp: number;
  dailyGoalXp: number;
  /** Local day, so the first celebration differs from day to day. */
  dayNumber: number;
  /** Number of finished sessions since the app started, with this one. */
  sessionEndSeq: number;
}

export interface SessionCelebration {
  timeline: SessionTimeline;
  /** Progress of the daily goal before this session. */
  fromPct: number;
}

/** Counts local calendar days. Days of 23 or 25 hours count as one. */
export function localDayNumber(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY;
}

/** The celebration grows with the result: a bigger one needs a bigger achievement. */
export function resolveSessionCelebration({
  finishedChapterWords,
  todayXp,
  sessionXp,
  dailyGoalXp,
  dayNumber,
  sessionEndSeq,
}: SessionResult): SessionCelebration {
  // A session over midnight can have more XP than the new day.
  const xpBefore = Math.max(0, todayXp - sessionXp);
  const reachedGoal = xpBefore < dailyGoalXp && todayXp >= dailyGoalXp;
  const variant = SMALL_TIMELINES[Math.max(0, dayNumber + sessionEndSeq - 1) % 3];
  return {
    timeline: finishedChapterWords || reachedGoal ? "leap" : variant,
    fromPct: formatDailyGoalProgressNl(xpBefore, dailyGoalXp).pct,
  };
}
