import {
  ActiveExamSessionSummary,
  ExamResultRow,
  LessonWithProgress,
} from "../core/db/repositories";
import {
  ScriptLessonDefinition,
  ScriptPhaseSummary,
} from "../features/alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../features/alphabet/engine/scriptExamEngine";
import {
  getDisplayPhaseNumber,
  getShortLessonTitle,
  LEARNING_PHASES,
  LearningPhase,
} from "./learningPathMeta";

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

export interface PhaseProgressSummary {
  phase: LearningPhase;
  lessons: LessonWithProgress[];
  passedChapters: number;
  totalChapters: number;
  allChaptersPassed: boolean;
  phaseExamKey: string;
  phaseExamPassed: boolean;
  phaseExamNeedsRemediation: boolean;
  phaseExamBestScore: number | null;
  isPhaseExamReady: boolean;
  isPhaseUnlocked: boolean;
  phaseLockMessageNl: string | null;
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
      totalChapters: number;
      passedPhases: number;
      totalPhases: number;
      refreshLesson: LessonWithProgress | null;
    };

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
  primaryAction: LearningNextAction | null;
  scriptPhase: ScriptPhaseSummary | null;
  isScriptGateActive: boolean;
}

export const MAX_PENDING_CHAPTER_EXAMS_FOR_ADVANCE = 2;

export function findPhaseForOrder(orderIndex: number): LearningPhase | null {
  return LEARNING_PHASES.find((p) => orderIndex >= p.minOrder && orderIndex <= p.maxOrder) ?? null;
}

export function getEffectiveChapterState(
  lesson: LessonWithProgress
): LessonWithProgress["chapterState"] {
  // Defensive guard against legacy rows that might have both passed=true and needsRemediation=true
  if (lesson.examPassed || lesson.chapterState === "passed") {
    return "passed";
  }
  if (
    lesson.totalWords > 0 &&
    (lesson.learnedWords >= lesson.totalWords || lesson.needsRemediation || lesson.hasAttemptedExam)
  ) {
    return lesson.needsRemediation ? "needs_remediation" : "ready_for_exam";
  }
  if (lesson.learnedWords > 0) {
    return "in_progress";
  }
  return "upcoming";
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
      const shortTitle = getShortLessonTitle(lesson.orderIndex, lesson.titleNl);
      return {
        titleNl: `Hoofdstuktoets: ${shortTitle}`,
        subtitleNl: `Hoofdstuk ${lesson.orderIndex} (${lesson.cefrLevel})`,
        lesson,
      };
    }
    return {
      titleNl: "Hoofdstuktoets",
      subtitleNl: "Lopende toetspoging",
    };
  }

  if (session.examKey === SCRIPT_PHASE_EXAM_KEY) {
    return {
      titleNl: "Fasetoets 1: Het schrift",
      subtitleNl: "Fase 1 (Pre-A1)",
    };
  }

  if (session.examKey.startsWith("phase_")) {
    const phaseId = Number(session.examKey.slice("phase_".length));
    const phase = LEARNING_PHASES.find((p) => p.id === phaseId);
    const displayPhaseNum = getDisplayPhaseNumber(phaseId);
    if (phase) {
      return {
        titleNl: `Fasetoets ${displayPhaseNum}: ${phase.title}`,
        subtitleNl: `Fase ${displayPhaseNum} (${phase.cefrLabel})`,
        phase,
      };
    }
    return {
      titleNl: `Fasetoets ${displayPhaseNum}`,
      subtitleNl: "Lopende fasetoets",
    };
  }

  return {
    titleNl: "Toets",
    subtitleNl: "Lopende toetspoging",
  };
}

export function pickWeakestPassedLesson(lessons: LessonWithProgress[]): LessonWithProgress | null {
  if (lessons.length === 0) return null;
  const sorted = [...lessons].sort((a, b) => {
    const scoreA = a.bestExamScore ?? 100;
    const scoreB = b.bestExamScore ?? 100;
    if (scoreA !== scoreB) return scoreA - scoreB;
    return a.orderIndex - b.orderIndex;
  });
  return sorted[0] ?? null;
}
