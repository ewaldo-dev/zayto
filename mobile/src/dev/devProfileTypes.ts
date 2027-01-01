import type { ReminderPreset } from "../core/db/repositories/ReminderRepository";
import type { SkillPillar } from "../db/schema";
import { ScriptLessonId } from "../features/alphabet/engine/scriptCurriculum";

export type DevApplyMode = "on_change" | "always";

export type DevOnboardingMicMode = "system" | "force_idle" | "granted" | "denied";

export type DevChapterTargetState =
  "upcoming" | "in_progress" | "ready_for_exam" | "needs_remediation" | "passed" | "mastered";

export type DevScriptExamState = "not_taken" | "passed" | "needs_remediation";

export type DevScriptMasteryLevel = "none" | "learning" | "review" | "mastered";

export type DevScriptPhaseConfig =
  | "none"
  | "skip"
  | "ready_for_exam"
  | "needs_remediation"
  | "all"
  | "mastered"
  | {
      completedCount?: number;
      completedIds?: ScriptLessonId[];
      skipped?: boolean;
      examState?: DevScriptExamState;
      mastery?: DevScriptMasteryLevel;
    };

export interface DevReviewDueConfig {
  /** Learned word cards shifted into the due queue (negative nextReviewAt). */
  dueWordCount: number;
  /** Subset of due cards marked with lapses and a failed log ("Moeilijke woorden"). */
  struggleWordCount?: number;
  /** Other learned words answered wrong a few minutes ago, and not due (ZAY-105). */
  missedTodayCount?: number;
  /** Seed a passed listening log on due cards so reviews start with Serto reading. */
  listeningPassed?: boolean;
}

export interface ResolvedReviewDueConfig {
  dueWordCount: number;
  struggleWordCount: number;
  missedTodayCount: number;
  listeningPassed: boolean;
}

/** Learned words of the seeded chapters that share one memory state (ADR-024). */
export interface DevSrsWordGroup {
  count: number;
  /** Takes words of this tier only; omit to take words of any tier. */
  priorityTier?: 1 | 2 | 3;
  /** FSRS stability in days; the review interval follows from it. */
  stability: number;
  answeredDaysAgo: number;
  /** Skills passed at the last answer. Learned words always passed "vocabulary". */
  pillars: ["vocabulary", ...SkillPillar[]];
}

/** Answers of yesterday on skipped words (ADR-025), all in one skipped chapter. */
export interface DevSkippedCheckConfig {
  /** Words answered right once, so today's round asks for the second proof. */
  waitingCount: number;
  /** Words answered wrong and then right in the retry. */
  wrongCount: number;
}

/** An exam that was left halfway and is still stored in `exam_sessions`. */
export type DevUnfinishedExamConfig = { answeredCount: number } & (
  | /** Chapter order index. */ { chapter: number; phase?: never }
  | /** Learning phase id. */ { phase: number; chapter?: never }
);

export interface DevReminderConfig {
  /** Stored reminder choice; the OS permission is a separate fact that a seed cannot set. */
  preset: ReminderPreset;
  offerCount?: number;
  /** Days between the last offer and the moment of seeding. */
  lastOfferedDaysAgo?: number;
  isOfferClosed?: boolean;
}

export interface DevPresetConfig {
  /**
   * - "on_change" (default): re-seeds only when the resolved config changes (tracks fingerprint in app_meta).
   * - "always": resets user progress to this profile on every app start/reload.
   */
  applyMode?: DevApplyMode;
  /** Target level (>= 1). Converted to minimum XP via totalXpForLevel(level) unless totalXp is set. */
  level?: number;
  /** Exact total XP override (>= 0). Takes precedence over `level`. */
  totalXp?: number;
  /** Today's XP (>= 0, clamped to totalXp). */
  todayXp?: number;
  /** Consecutive active days ending today (>= 0). */
  streakDays?: number;
  /**
   * Days between the last active day of the streak and today (>= 1, default 1). Only for a streak
   * without XP today: 2 leaves a rest day yesterday when enough days came before it.
   */
  streakEndedDaysAgo?: number;
  /** Alphabet / script phase state (lessons 1..6). */
  scriptPhase?: DevScriptPhaseConfig;
  /** Shorthand: marks chapters 1..N as "passed"; 0 marks none. */
  completedThroughChapter?: number;
  /** Per-chapter state overrides keyed by chapter orderIndex, parked chapters included. */
  chapters?: Record<number, DevChapterTargetState>;
  /**
   * Explicit passed phase exam IDs.
   * When omitted, automatically derived from phases where all chapters are "passed" or "mastered".
   */
  passedPhaseExams?: number[];
  /**
   * Optional dev-only override for the onboarding microphone primer step.
   * - "system" (default): reads the real OS permission state.
   * - "force_idle": ignores an existing granted OS permission so the primer CTA stays testable.
   * - "granted" / "denied": forces that UI state directly for quick layout testing.
   */
  onboardingMicMode?: DevOnboardingMicMode;
  /** Marks onboarding + legal consent complete even when no learning progress is seeded. */
  onboardingCompleted?: boolean;
  /** Simulates a restored OS backup landing on /welcome-back with backup notice marked seen. */
  welcomeBackPending?: boolean;
  /** Optional SRS due/struggle seeding for review lobby screenshots and testing. */
  reviewDue?: DevReviewDueConfig;
  /** Optional word groups with an exact memory state, to test planning and mastery. */
  srsWordGroups?: DevSrsWordGroup[];
  /** Optional earlier checks of skipped words; needs a passed phase exam. */
  skippedCheck?: DevSkippedCheckConfig;
  /** Optional chapter or phase exam that was left halfway. */
  unfinishedExam?: DevUnfinishedExamConfig;
  /** Optional practice reminder choice and offer history (ADR-023). */
  reminder?: DevReminderConfig;
  /** Counts every question after a session, and the store review, as already answered. */
  offersClosed?: boolean;
}

export interface DevExperienceConfig<TPreset extends string = string> extends DevPresetConfig {
  /** Master switch. Keep false in git; enable locally or via EXPO_PUBLIC_DEV_SEED_ENABLED=true. */
  enabled: boolean;
  /** Optional base preset that individual fields below can override. */
  preset?: TPreset;
}

export interface ResolvedScriptPhase {
  completedIds: ScriptLessonId[];
  skipped: boolean;
  examState: DevScriptExamState;
  mastery: DevScriptMasteryLevel;
}

export interface ResolvedDevExperienceProfile<TPreset extends string = string> {
  enabled: boolean;
  applyMode: DevApplyMode;
  preset: TPreset | null;
  totalXp: number;
  todayXp: number;
  streakDays: number;
  streakEndedDaysAgo: number;
  scriptPhase: ResolvedScriptPhase;
  chapters: Record<number, DevChapterTargetState>;
  passedPhaseExams: number[];
  onboardingMicMode: DevOnboardingMicMode;
  onboardingCompleted: boolean;
  welcomeBackPending: boolean;
  reviewDue: ResolvedReviewDueConfig;
  srsWordGroups: DevSrsWordGroup[];
  skippedCheck: DevSkippedCheckConfig | null;
  unfinishedExam: DevUnfinishedExamConfig | null;
  reminder: DevReminderConfig | null;
  offersClosed: boolean;
}
