import { trackerRepository } from "../../../core/db/repositories";
import { useAppStore } from "../../../store/useAppStore";
import { claimSaveOffer } from "../../backup/engine/saveOfferEngine";
import { claimReminderOffer } from "../../reminders/engine/reminderOfferEngine";
import { claimExamLevelOffer } from "./examLevelOfferEngine";

export type PostSessionOffer = "exam_level" | "reminder" | "save";

function isFirstPracticeDay(): boolean {
  try {
    return trackerRepository.countActiveLearningDays() <= 1;
  } catch (err) {
    console.warn("Failed to count the practised days:", err);
    return true;
  }
}

function claimFirstDueOffer(nowMs: number): PostSessionOffer | null {
  // The others are not stored as seen, so they come after a session on a later day.
  // Only a session arms the reminder; restored progress gets its save offer at once.
  const isAfterSession = useAppStore.getState().reminderOfferArmed;
  if (isAfterSession && isFirstPracticeDay()) return claimReminderOffer(nowMs) ? "reminder" : null;
  if (claimExamLevelOffer()) return "exam_level";
  if (claimReminderOffer(nowMs)) return "reminder";
  return claimSaveOffer(nowMs) ? "save" : null;
}

/**
 * Returns the offer the caller must open now, already counted as shown. One per session: the exam
 * level, then the reminder, then the save offer, and what is left waits for the next passed
 * session. The whole first practice day offers only the reminder. Restored progress arms only the
 * save offer. An open level-up or streak screen, or a session that is just being left, keeps them
 * waiting; see `usePostSessionOfferGate`.
 *
 * A save offer that made way is remembered, so the backup notice on Start does not follow at once.
 */
export function claimPostSessionOffer(nowMs: number = Date.now()): PostSessionOffer | null {
  const store = useAppStore.getState();
  if (store.showLevelUpModal || store.pendingLevelUp !== null) return null;
  if (store.activeStreakMoment !== null || store.isLeavingSession) return null;
  const offer = claimFirstDueOffer(nowMs);
  store.setPostSessionOffersArmed(false);
  if (offer === "save") store.setSaveOfferPostponedAtMs(null);
  else if (store.saveOfferArmed) store.setSaveOfferPostponedAtMs(nowMs);
  return offer;
}
