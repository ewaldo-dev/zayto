import { useAppStore } from "../../../store/useAppStore";
import { claimSaveOffer, isSaveOfferDue } from "../../backup/engine/saveOfferEngine";
import { claimReminderOffer, isReminderOfferDue } from "../../reminders/engine/reminderOfferEngine";
import { claimExamLevelOffer, isExamLevelOfferDue } from "./examLevelOfferEngine";

export type PostSessionOffer = "exam_level" | "reminder" | "save";

function isLevelUpWaiting(): boolean {
  const { showLevelUpModal, pendingLevelUp } = useAppStore.getState();
  return showLevelUpModal || pendingLevelUp !== null;
}

/** True when `claimPostSessionOffer` would return an offer now. Only looks. */
export function isPostSessionOfferDue(nowMs: number = Date.now()): boolean {
  if (isLevelUpWaiting()) return false;
  return isExamLevelOfferDue() || isReminderOfferDue(nowMs) || isSaveOfferDue(nowMs);
}

/**
 * Returns the offer the caller must open now, already counted as shown. The exam level comes after
 * the first lesson only and leaves the reminder for the screen after it. With either of them the
 * save offer waits for the next passed session. Restored progress arms only the save
 * offer. An open level-up keeps both waiting; see `usePostSessionOfferGate`.
 */
export function claimPostSessionOffer(nowMs: number = Date.now()): PostSessionOffer | null {
  if (isLevelUpWaiting()) return null;
  const store = useAppStore.getState();
  if (claimExamLevelOffer()) {
    store.setSaveOfferArmed(false);
    return "exam_level";
  }
  if (claimReminderOffer(nowMs)) {
    store.setSaveOfferArmed(false);
    return "reminder";
  }
  return claimSaveOffer(nowMs) ? "save" : null;
}
