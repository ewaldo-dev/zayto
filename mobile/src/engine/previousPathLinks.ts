import { lessonRepository } from "../core/db/repositories";
import {
  findLearningPhase,
  getLearningPath,
  isPreviousPathLesson,
  parsePhaseExamKey,
} from "./learningPathMeta";

const CHAPTER_EXAM_PREFIX = "chapter_";

/** An old link, for example from a browser history, can still name a parked chapter (ADR-029). */
export function isPreviousPathLessonId(lessonId: string): boolean {
  if (!getLearningPath().previousPath) return false;
  const lesson = lessonRepository.getById(lessonId);
  return Boolean(lesson && isPreviousPathLesson(lesson));
}

export function isPreviousPathExamKey(examKey: string): boolean {
  const { previousPath } = getLearningPath();
  if (!previousPath) return false;
  if (examKey.startsWith(CHAPTER_EXAM_PREFIX)) {
    return isPreviousPathLessonId(examKey.slice(CHAPTER_EXAM_PREFIX.length));
  }
  const phaseId = parsePhaseExamKey(examKey);
  return (
    phaseId !== null &&
    !findLearningPhase(phaseId) &&
    previousPath.phases.some((phase) => phase.id === phaseId)
  );
}
