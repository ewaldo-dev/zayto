import { DEFAULT_EXAM_LEVEL } from "../../../core/config/examLevelOptions";
import { examLevelOfferRepository, examRepository } from "../../../core/db/repositories";
import { useAppStore } from "../../../store/useAppStore";

/**
 * True after a passed session while the choice of the pass mark still waits, which starts with the
 * first passed script lesson. Learners who know exams or chose another level are left alone.
 */
export function isExamLevelOfferDue(): boolean {
  const { examLevelOfferArmed, examLevel } = useAppStore.getState();
  if (!examLevelOfferArmed || examLevel !== DEFAULT_EXAM_LEVEL) return false;
  try {
    return (
      examLevelOfferRepository.isWaiting() &&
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
