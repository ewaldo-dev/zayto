import { learningStartRepository, lessonRepository } from "../core/db/repositories";
import { getLearningPath, setRenewedChaptersAvailable } from "./learningPathMeta";
import { FIRST_RENEWED_CHAPTER_ID } from "./renewedLearningPath";

/**
 * Follows the chapters in the database, not the app version: when a content update fails, the
 * learner keeps the previous path. Call it right after the database opened, before anything reads
 * or writes progress.
 */
export function chooseLearningPath(): void {
  setRenewedChaptersAvailable(lessonRepository.hasActiveLesson(FIRST_RENEWED_CHAPTER_ID));
}

/**
 * Moves the learner to the current learning path (ADR-029). Runs at every start, and after a
 * restore or a reset. Does nothing while no older path exists. When it fails, nothing changed and
 * the next start tries again, so it never stops the app.
 */
export function runLearningPathTransition(): void {
  if (getLearningPath().previousPath === null) return;
  try {
    learningStartRepository.moveToCurrentPath();
  } catch (err) {
    console.warn("Failed to move the learner to the new learning path:", err);
  }
}

/** Whether the learner still has to see that the path was renewed. */
export function isPathNoticePending(): boolean {
  if (getLearningPath().previousPath === null) return false;
  try {
    return learningStartRepository.isNoticePending();
  } catch (err) {
    console.warn("Failed to read the notice about the new learning path:", err);
    return false;
  }
}
