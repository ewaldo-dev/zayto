import { ActiveExamSessionSummary, LessonWithProgress } from "../core/db/repositories";
import {
  ScriptLessonDefinition,
  ScriptPhaseSummary,
} from "../features/alphabet/engine/scriptCurriculum";
import type { ScriptRoundDefinition } from "../features/alphabet/engine/scriptRounds";
import { ChapterState, deriveChapterState } from "./chapterStateModel";
import {
  findLearningPhase,
  getShortLessonTitle,
  LearningPhase,
  parsePhaseExamKey,
  SCRIPT_PHASE_EXAM_KEY,
} from "./learningPathMeta";
import { getScriptWording } from "./scriptWording";

export type { CourseRound } from "./chapterStateModel";

export type LockReason =
  | "script_phase_incomplete"
  | "previous_phase_exam"
  | "previous_chapter_incomplete"
  | "too_many_pending_exams"
  | "phase_chapters_incomplete";

export interface ChapterLockInfo {
  isLocked: boolean;
  reason: LockReason | null;
  messageNl: string | null;
}

/** The one chapter status every screen shows. */
export type ChapterDisplayStatus =
  | "locked"
  | "available"
  | "in_progress"
  | "ready_for_exam"
  | "needs_remediation"
  | "passed"
  | "skipped"
  | "before_start";

export interface PhaseChapter extends LessonWithProgress {
  displayStatus: ChapterDisplayStatus;
}

/** The phase exam the learner can take now, for lock messages that lead somewhere. */
export interface OpenPhaseExam {
  examKey: string;
  displayPhaseNum: number;
  needsRemediation: boolean;
  remediationLessonId: string;
}

export interface PhaseProgressSummary {
  phase: LearningPhase;
  lessons: PhaseChapter[];
  passedChapters: number;
  /** Unpassed chapters of a passed phase that were not started since. */
  skippedChapters: number;
  /** Unpassed chapters that the learner started after moving on from the phase. */
  resumedChapters: number;
  totalChapters: number;
  allChaptersPassed: boolean;
  phaseExamKey: string;
  phaseExamPassed: boolean;
  /** The learner starts after this phase and did not pass its exam (ADR-029). */
  isBeforeStart?: boolean;
  phaseExamNeedsRemediation: boolean;
  phaseExamBestScore: number | null;
  isPhaseExamReady: boolean;
  /** Open while some chapters of the phase are not passed yet. */
  isPhaseExamEarly: boolean;
  isPhaseUnlocked: boolean;
  isPhaseExamUnlocked: boolean;
  phaseExamLockMessageNl: string | null;
}

export type LearningNextAction =
  | {
      kind: "resume_exam";
      session: ActiveExamSessionSummary;
      remainingSec: number;
      titleNl: string;
      subtitleNl: string;
      lesson?: LessonWithProgress;
      phase?: LearningPhase;
    }
  | {
      kind: "expired_exam";
      session: ActiveExamSessionSummary;
      titleNl: string;
      subtitleNl: string;
      lesson?: LessonWithProgress;
      phase?: LearningPhase;
    }
  | {
      kind: "script_lesson";
      lesson: ScriptLessonDefinition;
      completedCount: number;
      totalCount: number;
      /** One short round of the lesson; absent on the path that teaches whole lessons. */
      round?: ScriptRoundDefinition;
      /** Set when it is only the turn of the letters: the step for who prefers words. */
      alternative?: LearningNextAction;
    }
  | {
      kind: "script_phase_exam";
      examKey: string;
      needsRemediation: boolean;
    }
  | {
      kind: "phase_exam";
      phase: LearningPhase;
      examKey: string;
      needsRemediation: boolean;
      remediationTargetLessonId: string;
      secondaryLesson: LessonWithProgress | null;
    }
  | {
      kind: "remediate_exam";
      lesson: LessonWithProgress;
      examKey: string;
      secondaryLesson: LessonWithProgress | null;
      lockNoteNl: string | null;
    }
  | {
      kind: "chapter_exam";
      lesson: LessonWithProgress;
      examKey: string;
      secondaryLesson: LessonWithProgress | null;
      lockNoteNl: string | null;
    }
  | {
      kind: "lesson";
      lesson: LessonWithProgress;
      phase: LearningPhase | null;
    }
  | {
      kind: "completed";
      passedChapters: number;
      skippedChapters: number;
      resumedChapters: number;
      /** Chapters that the learner never had to do, because they started after them. */
      beforeStartChapters?: number;
      totalChapters: number;
      passedPhases: number;
      totalPhases: number;
      refreshLesson: LessonWithProgress | null;
      firstSkippedLesson: LessonWithProgress | null;
    };

export type ScriptNextAction = Extract<
  LearningNextAction,
  { kind: "script_lesson" | "script_phase_exam" }
>;

export type ScriptExamAction = Extract<ScriptNextAction, { kind: "script_phase_exam" }>;

export interface LearningProgressSnapshot {
  phases: PhaseProgressSummary[];
  currentPhase: PhaseProgressSummary | null;
  passedChaptersCount: number;
  totalChaptersCount: number;
  passedPhasesCount: number;
  totalPhasesCount: number;
  pendingChapterExamsCount: number;
  pendingExamsCount: number;
  chapterLocks: Record<string, ChapterLockInfo>;
  activeLessonId: string | null;
  activePhaseExamKey: string | null;
  openPhaseExam: OpenPhaseExam | null;
  primaryAction: LearningNextAction | null;
  scriptPhase: ScriptPhaseSummary | null;
  isScriptGateActive: boolean;
  /** The script exam beside the main step. Absent on the path that teaches the script first. */
  scriptSideAction?: ScriptExamAction | null;
}

/** True when the script is the step to take now, whether or not it locks the chapters. */
export function isScriptMainStep(
  progress: Pick<LearningProgressSnapshot, "isScriptGateActive" | "primaryAction">
): boolean {
  const action = progress.primaryAction;
  return (
    progress.isScriptGateActive ||
    action?.kind === "script_phase_exam" ||
    (action?.kind === "script_lesson" && !action.alternative)
  );
}

/** The learner did a round or an exam here. Known words alone do not count. */
export function hasVisitedChapter(
  lesson: Pick<LessonWithProgress, "isPractised" | "hasAttemptedExam">
): boolean {
  return Boolean(lesson.isPractised || lesson.hasAttemptedExam);
}

export const MAX_PENDING_CHAPTER_EXAMS_FOR_ADVANCE = 2;

export function getEffectiveChapterState(
  lesson: LessonWithProgress
): LessonWithProgress["chapterState"] {
  return deriveChapterState({
    totalWords: lesson.totalWords,
    learnedWords: lesson.learnedWords,
    examPassed: lesson.examPassed,
    needsRemediation: lesson.needsRemediation,
    hasAttemptedExam: lesson.hasAttemptedExam,
    existingState: lesson.chapterState,
  });
}

const STATUS_BY_CHAPTER_STATE: Record<ChapterState, ChapterDisplayStatus> = {
  upcoming: "available",
  in_progress: "in_progress",
  ready_for_exam: "ready_for_exam",
  needs_remediation: "needs_remediation",
  passed: "passed",
};

/**
 * Passed always wins. In a phase left behind every other chapter is skipped until the learner starts
 * it again, and from then on it is at least in progress.
 */
export function resolveChapterDisplayStatus(
  lesson: Pick<LessonWithProgress, "chapterState" | "isResumed">,
  isLocked: boolean,
  phaseExamPassed: boolean,
  isBeforeStart = false
): ChapterDisplayStatus {
  if (lesson.chapterState === "passed") return "passed";
  if (phaseExamPassed || isBeforeStart) {
    if (!lesson.isResumed) return phaseExamPassed ? "skipped" : "before_start";
    return lesson.chapterState === "upcoming"
      ? "in_progress"
      : STATUS_BY_CHAPTER_STATE[lesson.chapterState];
  }
  return isLocked ? "locked" : STATUS_BY_CHAPTER_STATE[lesson.chapterState];
}

export function resolveSessionMeta(
  session: ActiveExamSessionSummary,
  lessons: LessonWithProgress[]
): {
  titleNl: string;
  subtitleNl: string;
  lesson?: LessonWithProgress;
  phase?: LearningPhase;
} {
  if (session.examKey.startsWith("chapter_")) {
    const lessonId = session.examKey.slice("chapter_".length);
    const lesson = lessons.find((l) => l.id === lessonId);
    if (lesson) {
      const shortTitle = getShortLessonTitle(lesson.titleNl);
      return {
        titleNl: `Hoofdstuktoets: ${shortTitle}`,
        subtitleNl: `Hoofdstuk ${lesson.orderIndex}`,
        lesson,
      };
    }
    return {
      titleNl: "Hoofdstuktoets",
      subtitleNl: "Lopende toetspoging",
    };
  }

  if (session.examKey === SCRIPT_PHASE_EXAM_KEY) {
    const wording = getScriptWording();
    return {
      titleNl: wording.examTitleNl,
      subtitleNl: wording.phaseLabelNl ?? "Serto lezen",
    };
  }

  const phaseId = parsePhaseExamKey(session.examKey);
  if (phaseId !== null) {
    const phase = findLearningPhase(phaseId);
    if (phase) {
      return {
        titleNl: `Fasetoets ${phase.displayNumber}: ${phase.title}`,
        subtitleNl: `Fase ${phase.displayNumber}`,
        phase,
      };
    }
    return {
      titleNl: "Fasetoets",
      subtitleNl: "Lopende fasetoets",
    };
  }

  return {
    titleNl: "Toets",
    subtitleNl: "Lopende toetspoging",
  };
}

export function pickWeakestPassedLesson(lessons: LessonWithProgress[]): LessonWithProgress | null {
  const passed = lessons.filter((lesson) => lesson.chapterState === "passed");
  const sorted = passed.sort((a, b) => {
    const scoreA = a.bestExamScore ?? 100;
    const scoreB = b.bestExamScore ?? 100;
    if (scoreA !== scoreB) return scoreA - scoreB;
    return a.orderIndex - b.orderIndex;
  });
  return sorted[0] ?? null;
}
