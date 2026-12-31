import { DEFAULT_EXAM_LEVEL } from "../../../core/config/examLevelOptions";
import { examLevelOfferRepository, examRepository } from "../../../core/db/repositories";
import { useAppStore } from "../../../store/useAppStore";

/**
 * True while the choice of the pass mark waits after the first passed script lesson. Only looks:
 * learners who know exams, chose another level, or saw the choice before are left alone.
 */
export function isExamLevelOfferDue(): boolean {
  const { examLevelOfferArmed, examLevel } = useAppStore.getState();
  if (!examLevelOfferArmed || examLevel !== DEFAULT_EXAM_LEVEL) return false;
  try {
    return (
      !examLevelOfferRepository.isClosed() &&
      Object.keys(examRepository.getAllResults()).length === 0
    );
  } catch (err) {
    console.warn("Failed to evaluate the exam level offer:", err);
    return false;
  }
}

/** Returns true when the caller must open the choice now, already stored as seen. */
export function claimExamLevelOffer(): boolean {
  const isDue = isExamLevelOfferDue();
  useAppStore.getState().setExamLevelOfferArmed(false);
  if (!isDue) return false;
  try {
    examLevelOfferRepository.close();
    return true;
  } catch (err) {
    console.warn("Failed to store the exam level offer:", err);
    return false;
  }
}
