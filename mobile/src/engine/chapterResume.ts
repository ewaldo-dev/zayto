import { examRepository, lessonRepository, studyContentRepository } from "../core/db/repositories";
import { findLearningPhaseForOrder, isActivePathLesson } from "./learningPathMeta";

/** Key lookups only: this runs while the learner waits for the feedback on an answer. */
function isInPassedPhaseAndUnpassed(lessonId: string): boolean {
  const lesson = lessonRepository.getById(lessonId);
  if (!lesson || !isActivePathLesson(lesson)) return false;
  const phase = findLearningPhaseForOrder(lesson.orderIndex);
  if (!phase || !examRepository.getResult(`phase_${phase.id}`)?.passed) return false;
  return !examRepository.getResult(`chapter_${lessonId}`)?.passed;
}

/**
 * Remembers that the learner started a skipped chapter after all. Call it right before storing an
 * answer, so the learning path never shows a stale status. A failure must not cost the answer.
 */
export function markChapterResumedIfSkipped(lessonId: string): void {
  try {
    // Marking a chapter that was already started again changes nothing.
    if (isInPassedPhaseAndUnpassed(lessonId)) studyContentRepository.markChapterResumed(lessonId);
  } catch (err) {
    console.warn("Failed to mark the skipped chapter as started:", err);
  }
}
