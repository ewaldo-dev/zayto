export const MIN_VISIBLE_PROGRESS_PCT = 6;
const DEFAULT_MIN_SEGMENT_PCT = 3;
const VOCAB_MILESTONES = [25, 50, 100, 200, 350, 500, 750, 1000, 1500];

export interface DailyGoalProgressNl {
  todayXp: number;
  dailyGoalXp: number;
  reached: boolean;
  pct: number;
  metaNl: string;
  hintNl: string | undefined;
  inlineStatusNl: string;
  compactInlineNl: string;
  compactValueNl: string;
}

export type ChapterRoundMetaContext = "before_round" | "after_round";
export type StoryProgressPhase = "intro" | "read" | "questions" | "complete";

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function sanitizeNonNegativeInt(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.round(value);
}

/**
 * Computes an honest visible progress percentage in [0, 100].
 * Unstarted progress (current <= 0) stays strictly at 0%.
 * Any real non-zero progress receives a legible minimum visual floor.
 */
export function computeVisibleProgressPct(
  current: number,
  total: number,
  minNonZeroPct = MIN_VISIBLE_PROGRESS_PCT
): number {
  if (!Number.isFinite(current) || !Number.isFinite(total) || total <= 0 || current <= 0) {
    return 0;
  }
  if (current >= total) {
    return 100;
  }
  const safeMin = clampPct(minNonZeroPct);
  const raw = Math.round((current / total) * 100);
  return Math.max(safeMin, Math.min(99, raw));
}

/**
 * Computes session progress from unique completed items against the initial round size.
 * Because retries never inflate `initialTotalCount` or decrement `completedUniqueCount`,
 * progress is strictly monotonic without mutating refs during render.
 */
export function computeUniqueStepProgressPct(
  completedUniqueCount: number,
  initialTotalCount: number,
  minStartedPct = MIN_VISIBLE_PROGRESS_PCT
): number {
  if (!Number.isFinite(initialTotalCount) || initialTotalCount <= 0) {
    return 0;
  }
  const safeCompleted =
    Number.isFinite(completedUniqueCount) && completedUniqueCount > 0 ? completedUniqueCount : 0;
  if (safeCompleted >= initialTotalCount) {
    return 100;
  }
  const safeMin = clampPct(minStartedPct);
  const raw = Math.round((safeCompleted / initialTotalCount) * 100);
  return Math.max(safeMin, Math.min(99, raw));
}

/**
 * Computes onboarding step progress with visible early momentum while holding the
 * final step at 90% so tapping the completion CTA genuinely closes the flow.
 */
export function computeOnboardingProgressPct(stepIndex: number, totalSteps: number): number {
  if (!Number.isFinite(stepIndex) || !Number.isFinite(totalSteps) || totalSteps <= 0) {
    return 0;
  }
  const safeTotal = Math.max(1, Math.round(totalSteps));
  const clampedIdx = Math.max(0, Math.min(safeTotal - 1, Math.round(stepIndex)));
  if (clampedIdx >= safeTotal - 1) {
    return 90;
  }
  return Math.min(90, Math.round(((clampedIdx + 1) / safeTotal) * 100));
}

/**
 * Computes calm linear progress across the 3-step Chapter Story flow,
 * interpolating smoothly from 67% to 100% across comprehension questions.
 */
export function computeStoryProgressPct(
  phase: StoryProgressPhase,
  questionIndex: number,
  totalQuestions: number,
  isCurrentQuestionAnswered: boolean,
  isQuestionReview = false
): number {
  if (phase === "intro") return 33;
  if (phase === "complete") return 100;
  if (phase === "read" && !isQuestionReview) return 67;

  if (!Number.isFinite(totalQuestions) || totalQuestions <= 0) {
    return 67;
  }
  const safeTotal = Math.max(1, Math.round(totalQuestions));
  const safeIdx = Number.isFinite(questionIndex)
    ? Math.max(0, Math.min(safeTotal - 1, Math.round(questionIndex)))
    : 0;
  const completedQuestions = Math.min(safeTotal, safeIdx + (isCurrentQuestionAnswered ? 1 : 0));
  return Math.min(100, 67 + Math.round((completedQuestions / safeTotal) * 33));
}

/**
 * Single source of truth for daily XP goal progress and Small-Area Hypothesis framing.
 * - Below 50%: accumulated XP only (`hintNl` is undefined, no filler copy).
 * - At/above 50% and below 100%: remaining XP proximity ("Nog X XP tot je dagdoel").
 * - At/above 100%: honest earned XP (never capped in text), bar clamped to 100%.
 */
export function formatDailyGoalProgressNl(
  todayXp: number,
  dailyGoalXp: number
): DailyGoalProgressNl {
  const safeToday = sanitizeNonNegativeInt(todayXp);
  const safeGoal = sanitizeNonNegativeInt(dailyGoalXp);

  if (safeGoal === 0) {
    return {
      todayXp: safeToday,
      dailyGoalXp: 0,
      reached: false,
      pct: 0,
      metaNl: `${safeToday} XP`,
      hintNl: undefined,
      inlineStatusNl: `Vandaag: ${safeToday} XP`,
      compactInlineNl: `Dagdoel: ${safeToday} XP`,
      compactValueNl: `${safeToday} XP`,
    };
  }

  const remainingXp = Math.max(0, safeGoal - safeToday);
  const reached = safeToday >= safeGoal;
  const pct = computeVisibleProgressPct(safeToday, safeGoal, MIN_VISIBLE_PROGRESS_PCT);
  const metaNl = `${safeToday} / ${safeGoal} XP`;

  if (reached) {
    return {
      todayXp: safeToday,
      dailyGoalXp: safeGoal,
      reached: true,
      pct: 100,
      metaNl,
      hintNl: "Dagdoel behaald",
      inlineStatusNl: `Vandaag: ${safeToday}/${safeGoal} XP (doel behaald)`,
      compactInlineNl: `Dagdoel: ${metaNl} (behaald)`,
      compactValueNl: `${safeToday} XP`,
    };
  }

  if (safeToday / safeGoal >= 0.5) {
    return {
      todayXp: safeToday,
      dailyGoalXp: safeGoal,
      reached: false,
      pct,
      metaNl,
      hintNl: `Nog ${remainingXp} XP tot je dagdoel`,
      inlineStatusNl: `Vandaag: ${safeToday}/${safeGoal} XP (nog ${remainingXp} XP)`,
      compactInlineNl: `Dagdoel: ${metaNl} (nog ${remainingXp} XP)`,
      compactValueNl: `Nog ${remainingXp} XP`,
    };
  }

  return {
    todayXp: safeToday,
    dailyGoalXp: safeGoal,
    reached: false,
    pct,
    metaNl,
    hintNl: undefined,
    inlineStatusNl: `Vandaag: ${safeToday}/${safeGoal} XP`,
    compactInlineNl: `Dagdoel: ${metaNl}`,
    compactValueNl: `${safeToday}/${safeGoal} XP`,
  };
}

/**
 * Small-Area proximity label for multi-step milestones (e.g. phase exams).
 * Returns undefined below 50% so early screens remain calm and uncluttered.
 */
export function formatMilestoneProximityNl(
  completed: number,
  total: number,
  unitSingularNl: string,
  unitPluralNl: string,
  milestoneLabelNl: string
): string | undefined {
  if (!Number.isFinite(completed) || !Number.isFinite(total)) {
    return undefined;
  }
  const safeTotal = Math.round(total);
  if (safeTotal <= 0) {
    return undefined;
  }
  const safeCompleted = Math.max(0, Math.round(completed));
  if (safeCompleted >= safeTotal) {
    return `Klaar voor ${milestoneLabelNl}`;
  }
  if (safeCompleted / safeTotal < 0.5) {
    return undefined;
  }
  const remaining = safeTotal - safeCompleted;
  const unit = remaining === 1 ? unitSingularNl : unitPluralNl;
  return `Nog ${remaining} ${unit} tot ${milestoneLabelNl}`;
}

/**
 * Formats chapter round progress before starting a round or after completing one.
 * Pass `remainingRoundsOverride` in `after_round` context when derived directly from
 * unlearned words (`Math.ceil(unlearnedWords / batchSize)`) so partial final rounds
 * never prematurely claim "Klaar voor de hoofdstuktoets".
 */
export function formatChapterRoundMetaNl(
  currentRound: number,
  totalRounds: number,
  context: ChapterRoundMetaContext,
  remainingRoundsOverride?: number
): string {
  const safeTotal = Number.isFinite(totalRounds) && totalRounds > 0 ? Math.round(totalRounds) : 1;
  const safeCurrent = Number.isFinite(currentRound)
    ? Math.max(1, Math.min(safeTotal, Math.round(currentRound)))
    : 1;

  if (context === "before_round") {
    if (safeTotal === 1 || safeCurrent >= safeTotal) {
      return "Laatste ronde voor de toets";
    }
    return `Ronde ${safeCurrent} van ${safeTotal}`;
  }

  const remaining =
    remainingRoundsOverride !== undefined && Number.isFinite(remainingRoundsOverride)
      ? Math.max(0, Math.round(remainingRoundsOverride))
      : Math.max(0, safeTotal - safeCurrent);
  if (remaining === 0) {
    return "Klaar voor de hoofdstuktoets";
  }
  if (remaining === 1) {
    return "Nog 1 ronde tot de hoofdstuktoets";
  }
  return `Ronde ${safeCurrent} van ${safeTotal} afgerond`;
}

/** Next learned-word milestone, ending at the full word list; `null` once all are learned. */
export function nextVocabMilestone(learnedWords: number, totalWords: number): number | null {
  const learned = sanitizeNonNegativeInt(learnedWords);
  if (learned >= totalWords) return null;
  return Math.min(totalWords, VOCAB_MILESTONES.find((step) => step > learned) ?? totalWords);
}

/**
 * Normalizes multi-segment horizontal bar percentages so every non-zero segment
 * remains visually legible (>= minNonZeroPct) while guaranteeing sum <= 100%.
 */
export function normalizeSegmentedBarPcts(
  segments: readonly number[],
  minNonZeroPct = DEFAULT_MIN_SEGMENT_PCT
): number[] {
  if (segments.length === 0) return [];
  const safeMin = clampPct(minNonZeroPct);

  const sanitized = segments.map((value) =>
    Number.isFinite(value) && value > 0 ? Math.min(100, value) : 0
  );
  const activeIndices: number[] = [];
  const lifted = sanitized.map((value, idx) => {
    if (value <= 0) return 0;
    activeIndices.push(idx);
    return Math.max(safeMin, value);
  });

  if (activeIndices.length === 0) {
    return lifted;
  }

  const totalLifted = lifted.reduce((acc, v) => acc + v, 0);
  if (totalLifted <= 100) {
    return lifted;
  }

  const minSum = activeIndices.length * safeMin;
  if (minSum >= 100) {
    const even = 100 / activeIndices.length;
    return lifted.map((v) => (v > 0 ? even : 0));
  }

  const excess = totalLifted - 100;
  const trimmableTotal = lifted.reduce((acc, v) => acc + (v > safeMin ? v - safeMin : 0), 0);

  if (trimmableTotal <= 0) {
    const scale = 100 / totalLifted;
    return lifted.map((v) => v * scale);
  }

  return lifted.map((v) => {
    if (v <= safeMin) return v;
    const share = (v - safeMin) / trimmableTotal;
    return Math.max(safeMin, v - excess * share);
  });
}
