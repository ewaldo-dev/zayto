import { Platform } from "react-native";
import {
  reminderRepository,
  storeReviewRepository,
  trackerRepository,
} from "../../../core/db/repositories";
import { useAppStore } from "../../../store/useAppStore";
import { shouldShowReminderOffer } from "../model/reminderOfferPolicy";

/** Returns true when the caller must open the reminder offer now, already counted as shown. */
export function claimReminderOffer(nowMs: number): boolean {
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
