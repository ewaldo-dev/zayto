import type { LessonWithProgress } from "../core/db/repositories";
import type { ScriptPhaseSummary } from "../features/alphabet/engine/scriptCurriculum";
import { getShortLessonTitle } from "./learningPathMeta";
import {
  type ChapterLockInfo,
  MAX_PENDING_CHAPTER_EXAMS_FOR_ADVANCE,
} from "./learningProgressModel";

const UNLOCKED: ChapterLockInfo = { isLocked: false, reason: null, messageNl: null };

export interface PhaseLockContext {
  isPhaseUnlocked: boolean;
  phaseExamPassed: boolean;
  phaseLockMessageNl: string | null;
  /** Set while Part 1 still gates everything after it. */
  scriptLockMessageNl: string | null;
  pendingChapterExamsCount: number;
}

export function buildScriptLockMessageNl(scriptPhase: ScriptPhaseSummary | null): string {
  return scriptPhase?.isPlacementRelevant
    ? "Rond eerst Deel 1 (Het schrift) en Fasetoets 1 af, of haal de plaatsingstoets."
    : "Rond eerst Fasetoets 1 (Het schrift) af om Deel 2 vrij te spelen.";
}

/** Names the exam that is open now, never one that is itself still locked. */
export function buildPhaseLockMessageNl(
  displayPhaseNum: number,
  openDisplayPhaseNum: number
): string {
  return openDisplayPhaseNum === displayPhaseNum - 1
    ? `Haal eerst Fasetoets ${openDisplayPhaseNum} om Fase ${displayPhaseNum} vrij te spelen.`
    : `Je bent nu in Fase ${openDisplayPhaseNum}. Haal eerst Fasetoets ${openDisplayPhaseNum}.`;
}

/** Resolves the lock of the chapter at `idx` within the ordered chapters of its phase. */
export function resolveChapterLock(
  phaseLessons: readonly LessonWithProgress[],
  idx: number,
  context: PhaseLockContext
): ChapterLockInfo {
  // A passed chapter never locks again, and a passed phase exam opens every chapter it skipped.
  if (phaseLessons[idx].chapterState === "passed" || context.phaseExamPassed) return UNLOCKED;

  if (context.scriptLockMessageNl !== null) {
    return {
      isLocked: true,
      reason: "script_phase_incomplete",
      messageNl: context.scriptLockMessageNl,
    };
  }
  if (!context.isPhaseUnlocked) {
    return {
      isLocked: true,
      reason: "previous_phase_exam",
      messageNl: context.phaseLockMessageNl,
    };
  }
  if (idx === 0) return UNLOCKED;

  const previous = phaseLessons[idx - 1];
  if (previous.chapterState === "passed") return UNLOCKED;
  if (previous.chapterState === "ready_for_exam" || previous.chapterState === "needs_remediation") {
    return context.pendingChapterExamsCount < MAX_PENDING_CHAPTER_EXAMS_FOR_ADVANCE
      ? UNLOCKED
      : {
          isLocked: true,
          reason: "too_many_pending_exams",
          messageNl: "Je hebt al 2 openstaande toetsen. Haal eerst een toets om verder te gaan.",
        };
  }
  const previousTitle = getShortLessonTitle(previous.orderIndex, previous.titleNl);
  return {
    isLocked: true,
    reason: "previous_chapter_incomplete",
    messageNl: `Rond eerst ${previousTitle} af om dit hoofdstuk vrij te spelen.`,
  };
}
