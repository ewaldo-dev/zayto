import { ExamType } from "../../db/schema";
import { LessonWithProgress } from "../../core/db/repositories";
import { findLearningPhase, parsePhaseExamKey } from "../../engine/learningPathMeta";
import { LearningProgressSnapshot } from "../../engine/learningProgress";
import { isPreviousPathLessonId } from "../../engine/previousPathLinks";

const STRICT_CHAPTER_KEY_RE = /^chapter_([a-z0-9_-]+)$/;

export interface ParsedExamKey {
  examType: ExamType;
  targetId: string;
}

export function parseStrictExamKey(rawKey: string): ParsedExamKey | null {
  if (typeof rawKey !== "string") return null;
  const trimmed = rawKey.trim();
  const chapterMatch = STRICT_CHAPTER_KEY_RE.exec(trimmed);
  if (chapterMatch) {
    return { examType: "chapter", targetId: chapterMatch[1] };
  }
  const phaseId = parsePhaseExamKey(trimmed);
  if (phaseId === null || !findLearningPhase(phaseId)) return null;
  return { examType: "phase", targetId: String(phaseId) };
}

export interface ExamAccessCheck {
  allowed: boolean;
  lockMessageNl: string | null;
}

/**
 * Verifies whether a new exam attempt is unlocked according to the learner's progression snapshot.
 */
export function checkExamAccess(
  parsed: ParsedExamKey,
  progress: LearningProgressSnapshot
): ExamAccessCheck {
  if (parsed.examType === "chapter") {
    const lock = progress.chapterLocks[parsed.targetId];
    if (lock?.isLocked) {
      return {
        allowed: false,
        lockMessageNl: lock.messageNl ?? "Deze hoofdstuktoets is nog vergrendeld.",
      };
    }
    if (!lock && isPreviousPathLessonId(parsed.targetId)) {
      return { allowed: false, lockMessageNl: "Dit hoofdstuk hoort bij het oude leerpad." };
    }
    return { allowed: true, lockMessageNl: null };
  }

  const phaseId = Number(parsed.targetId);
  const phaseSummary = progress.phases.find((p) => p.phase.id === phaseId);
  if (!phaseSummary) {
    return { allowed: false, lockMessageNl: "Onbekende fasetoets." };
  }
  if (!phaseSummary.isPhaseExamUnlocked) {
    return {
      allowed: false,
      lockMessageNl: phaseSummary.phaseExamLockMessageNl ?? "Deze fasetoets is nog vergrendeld.",
    };
  }
  return { allowed: true, lockMessageNl: null };
}

/**
 * Verifies that a remediation lesson actually belongs to the chapter or phase identified by examKey.
 */
export function doesLessonMatchExamKey(
  lessonId: string,
  examKey: string,
  lessons: Pick<LessonWithProgress, "id" | "orderIndex">[]
): boolean {
  const parsed = parseStrictExamKey(examKey);
  if (!parsed || !lessonId) return false;

  if (parsed.examType === "chapter") {
    return lessonId === parsed.targetId;
  }

  const phase = findLearningPhase(Number(parsed.targetId));
  if (!phase) return false;

  const lesson = lessons.find((l) => l.id === lessonId);
  if (!lesson) return false;

  return lesson.orderIndex >= phase.minOrder && lesson.orderIndex <= phase.maxOrder;
}
