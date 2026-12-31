import { useAppStore } from "../../../store/useAppStore";
import { claimSaveOffer } from "../../backup/engine/saveOfferEngine";
import { claimReminderOffer } from "../../reminders/engine/reminderOfferEngine";
import { claimExamLevelOffer } from "./examLevelOfferEngine";

export type PostSessionOffer = "exam_level" | "reminder" | "save";

/**
 * Returns the offer the caller must open now, already counted as shown. The exam level comes after
 * the first lesson only and leaves the reminder for the screen after it. With either of them the
 * save offer waits for the next passed session. Restored progress arms only the save
 * offer. An open level-up keeps both waiting; see `usePostSessionOfferGate`.
 */
export function claimPostSessionOffer(nowMs: number = Date.now()): PostSessionOffer | null {
  const store = useAppStore.getState();
  if (store.showLevelUpModal || store.pendingLevelUp !== null) return null;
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
