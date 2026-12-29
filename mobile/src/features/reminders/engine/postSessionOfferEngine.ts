import { Platform } from "react-native";
import {
  reminderRepository,
  storeReviewRepository,
  trackerRepository,
} from "../../../core/db/repositories";
import { useAppStore } from "../../../store/useAppStore";
import { claimSaveOffer } from "../../backup/engine/saveOfferEngine";
import { shouldShowReminderOffer } from "../model/reminderOfferPolicy";

export type PostSessionOffer = "reminder" | "save";

function claimReminderOffer(nowMs: number): boolean {
  const store = useAppStore.getState();
  if (!store.reminderOfferArmed) return false;
  store.setReminderOfferArmed(false);
  if (Platform.OS === "web") return false;
  try {
    const state = reminderRepository.getState();
    const isDue = shouldShowReminderOffer({
      state,
      activeDaysSinceOffer:
        state.lastOfferedAtMs === null
          ? 0
          : trackerRepository.countActiveLearningDaysAfter(new Date(state.lastOfferedAtMs)),
      lastReviewPromptAtMs: storeReviewRepository.getState().lastPromptedAtMs,
      nowMs,
    });
    if (!isDue) return false;
    store.setReminder(reminderRepository.recordOffered(nowMs));
    return true;
  } catch (err) {
    console.warn("Failed to evaluate the reminder offer:", err);
    return false;
  }
}

/**
 * Returns the one offer the caller must open now, already counted as shown. Reminders go first;
 * the save offer then waits for the next passed session. Restored progress arms only the save
 * offer. An open level-up keeps both waiting; see `useSaveOfferGate`.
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
