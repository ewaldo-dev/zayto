import { useAppStore } from "../../../store/useAppStore";
import { claimSaveOffer } from "../../backup/engine/saveOfferEngine";
import { claimReminderOffer } from "../../reminders/engine/reminderOfferEngine";

export type PostSessionOffer = "reminder" | "save";

/**
 * Returns the one offer the caller must open now, already counted as shown. Reminders go first;
 * the save offer then waits for the next passed session. Restored progress arms only the save
 * offer. An open level-up keeps both waiting; see `usePostSessionOfferGate`.
 */
export function claimPostSessionOffer(nowMs: number = Date.now()): PostSessionOffer | null {
  const store = useAppStore.getState();
  if (store.showLevelUpModal || store.pendingLevelUp !== null) return null;
  if (claimReminderOffer(nowMs)) {
    store.setSaveOfferArmed(false);
    return "reminder";
  }
  return claimSaveOffer(nowMs) ? "save" : null;
}
