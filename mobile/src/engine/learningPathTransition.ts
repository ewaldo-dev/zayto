import { learningStartRepository } from "../core/db/repositories";
import { getLearningPath } from "./learningPathMeta";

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
