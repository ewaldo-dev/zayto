import { studyContentRepository } from "../core/db/repositories";
import { readLearningProgress } from "./learningProgressReader";

/**
 * Remembers that the learner started a skipped chapter after all. Call it right before storing an
 * answer, so the learning path never shows a stale status. A failure must not cost the answer.
 */
export function markChapterResumedIfSkipped(lessonId: string): void {
  try {
    const isSkipped = readLearningProgress().phases.some((phase) =>
      phase.lessons.some((l) => l.id === lessonId && l.displayStatus === "skipped")
    );
    if (isSkipped) studyContentRepository.markChapterResumed(lessonId);
  } catch (err) {
    console.warn("Failed to mark the skipped chapter as started:", err);
  }
}
