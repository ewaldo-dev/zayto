import { Platform } from "react-native";
import {
  reminderRepository,
  storeReviewRepository,
  trackerRepository,
} from "../../../core/db/repositories";
import { useAppStore } from "../../../store/useAppStore";
import { shouldShowReminderOffer } from "../model/reminderOfferPolicy";

/**
 * Every condition for the reminder offer, without counting it as shown. Permission that is already
 * given still leaves a time to choose; permission that is not read yet never holds the offer back.
 */
export function isReminderOfferDue(nowMs: number): boolean {
  const { reminderOfferArmed, reminderDelivery } = useAppStore.getState();
  if (!reminderOfferArmed || Platform.OS === "web" || reminderDelivery === "blocked") return false;
  try {
    const state = reminderRepository.getState();
    return shouldShowReminderOffer({
      state,
      activeDaysSinceOffer:
        state.lastOfferedAtMs === null
          ? 0
          : trackerRepository.countActiveLearningDaysAfter(new Date(state.lastOfferedAtMs)),
      lastReviewPromptAtMs: storeReviewRepository.getState().lastPromptedAtMs,
      nowMs,
    });
  } catch (err) {
    console.warn("Failed to evaluate the reminder offer:", err);
    return false;
  }
}

/** Returns true when the caller must open the reminder offer now, already counted as shown. */
export function claimReminderOffer(nowMs: number): boolean {
  const isDue = isReminderOfferDue(nowMs);
  const store = useAppStore.getState();
  store.setReminderOfferArmed(false);
  if (!isDue) return false;
  try {
    store.setReminder(reminderRepository.recordOffered(nowMs));
    return true;
  } catch (err) {
    console.warn("Failed to store the reminder offer:", err);
    return false;
  }
}
