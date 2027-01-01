import { formatDayCountNl, formatRestDaysNl } from "../../../core/progress/dayStatusModel";
import { type StreakSummary, toDayNumber, toIsoDate } from "../../../engine/streakModel";
import { STORE_REVIEW_QUIET_MS } from "../../store-review/model/storeReviewPolicy";

/** `return` is a new streak of a learner who practised on earlier days. */
export type StreakMomentKind = "first" | "return" | "milestone" | "daily";

type StreakDays = Pick<
  StreakSummary,
  "currentStreak" | "restDays" | "coveredDates" | "lastActiveDateIso"
>;

/** What the streak screen shows, fixed when it opens. */
export interface StreakMoment extends StreakDays {
  kind: StreakMomentKind;
  todayIso: string;
  isEarned: boolean;
}

export interface StreakWeekDay {
  dateIso: string;
  status: "practiced" | "rest" | "upcoming";
  isToday: boolean;
}

const WEEK_DAYS = 7;
const YEAR_DAYS = 365;
const MILESTONES = [7, 14, 30, 50, 100, 200];

const MILESTONE_NOTES_NL: Record<number, string> = {
  7: "Een hele week Surayt.",
  14: "Twee hele weken Surayt.",
  [YEAR_DAYS]: "Een heel jaar Surayt.",
};

/** A last day of tomorrow comes from a trip west; later days only come from a wrong clock. */
function wasShownToday(lastShownIso: string | null, todayIso: string): boolean {
  const lastShown = lastShownIso === null ? null : toDayNumber(lastShownIso);
  const today = toDayNumber(todayIso);
  if (lastShown === null || today === null) return false;
  return lastShown === today || lastShown === today + 1;
}

/** The first practice of the day that went at least a little right. */
export function isStreakMomentDue(input: {
  armed: boolean;
  earned: boolean;
  practicedToday: boolean;
  todayXp: number;
  todayReviews: number;
  lastShownIso: string | null;
  todayIso: string;
  lastReviewPromptAtMs: number | null;
  nowMs: number;
}): boolean {
  const { lastReviewPromptAtMs, nowMs } = input;
  if (!input.armed || !input.practicedToday) return false;
  if (!input.earned && input.todayXp <= 0 && input.todayReviews <= 0) return false;
  if (wasShownToday(input.lastShownIso, input.todayIso)) return false;
  return lastReviewPromptAtMs === null || nowMs - lastReviewPromptAtMs >= STORE_REVIEW_QUIET_MS;
}

export function resolveMomentKind({
  currentStreak,
  activeLearningDays,
}: {
  currentStreak: number;
  activeLearningDays: number;
}): StreakMomentKind {
  if (currentStreak <= 1) return activeLearningDays <= 1 ? "first" : "return";
  const isMilestone = MILESTONES.includes(currentStreak) || currentStreak % YEAR_DAYS === 0;
  return isMilestone ? "milestone" : "daily";
}

/** After a break the number stands still, so nothing looks like starting over from zero. */
export function resolveNumberRoll(
  kind: StreakMomentKind,
  currentStreak: number
): { from: number; to: number } {
  const from = kind === "return" ? currentStreak : Math.max(0, currentStreak - 1);
  return { from, to: currentStreak };
}

/** Stands under the large number, so it leaves the number out. */
export function formatStreakCaptionNl(days: number): string {
  return `${days === 1 ? "dag" : "dagen"} in je reeks`;
}

export function formatStreakHeadingNl(days: number): string {
  return `Reeks van ${formatDayCountNl(days)}`;
}

/** Starts at the first day of a young streak; a longer one shows the seven days up to today. */
export function buildStreakWeek({
  currentStreak,
  coveredDates,
  lastActiveDateIso,
  todayIso,
}: Omit<StreakDays, "restDays"> & { todayIso: string }): StreakWeekDay[] {
  const today = toDayNumber(todayIso) ?? 0;
  const lastActive = (lastActiveDateIso && toDayNumber(lastActiveDateIso)) || today;
  const streakStart = lastActive - (currentStreak + coveredDates.length - 1);
  const firstDay = Math.max(streakStart, today - (WEEK_DAYS - 1));

  return Array.from({ length: WEEK_DAYS }, (_, index) => {
    const day = firstDay + index;
    const dateIso = toIsoDate(day);
    const practicedOrUpcoming = day <= lastActive ? "practiced" : "upcoming";
    return {
      dateIso,
      status: coveredDates.includes(dateIso) ? "rest" : practicedOrUpcoming,
      isToday: day === today,
    };
  });
}

export function resolveStreakMessageNl({
  kind,
  currentStreak,
  restDays,
  coveredDates,
  todayIso,
}: Omit<StreakDays, "lastActiveDateIso"> & {
  kind: StreakMomentKind;
  todayIso: string;
}): string {
  if (kind === "first") return "Je reeks is begonnen. Eén goed antwoord per dag is genoeg.";
  if (kind === "return") return "Fijn dat je er weer bent. Je tak groeit verder.";
  if (kind === "milestone") {
    const note = MILESTONE_NOTES_NL[currentStreak] ?? "Je tak groeit met je mee.";
    return `${currentStreak} oefendagen. ${note}`;
  }
  const today = toDayNumber(todayIso) ?? 0;
  const wasCovered = (daysAgo: number) => coveredDates.includes(toIsoDate(today - daysAgo));
  if (wasCovered(1)) {
    return wasCovered(2)
      ? "Je had 2 rustdagen. Je reeks loopt door."
      : "Gisteren was een rustdag. Je reeks loopt door.";
  }
  if (restDays > 1) return `Je hebt ${restDays} rustdagen gespaard.`;
  return formatRestDaysNl({ restDays, currentStreak }) ?? "";
}
