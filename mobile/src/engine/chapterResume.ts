import {
  examRepository,
  learningStartRepository,
  lessonRepository,
  studyContentRepository,
} from "../core/db/repositories";
import { getLearningPath, isActivePathLesson, isChapterLeftBehind } from "./learningPathMeta";

/** Key lookups only: this runs while the learner waits for the feedback on an answer. */
function isLeftBehindAndUnpassed(lessonId: string): boolean {
  const lesson = lessonRepository.getById(lessonId);
  if (!lesson || !isActivePathLesson(lesson)) return false;
  const isExamPassed = (examKey: string) => Boolean(examRepository.getResult(examKey)?.passed);
  const startPhaseId = getLearningPath().previousPath
    ? learningStartRepository.getStartPhaseId()
    : null;
  return (
    isChapterLeftBehind(lesson.orderIndex, isExamPassed, startPhaseId) &&
    !isExamPassed(`chapter_${lessonId}`)
  );
}

/**
 * Remembers that the learner started a skipped chapter after all. Call it right before storing an
 * answer, so the learning path never shows a stale status. A failure must not cost the answer.
 */
export function markChapterResumedIfSkipped(lessonId: string): void {
  try {
    // Marking a chapter that was already started again changes nothing.
    if (isLeftBehindAndUnpassed(lessonId)) studyContentRepository.markChapterResumed(lessonId);
  } catch (err) {
    console.warn("Failed to mark the skipped chapter as started:", err);
  }
}
