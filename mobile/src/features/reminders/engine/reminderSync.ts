import { AppState } from "react-native";
import {
  analyticsRepository,
  reminderRepository,
  ReminderPreset,
} from "../../../core/db/repositories";
import { resetLocalTimeZoneCache } from "../../../core/utils/localTimeZone";
import { setSessionCompletedListener } from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import { buildReminderPlan } from "../model/reminderPlanModel";
import { readReminderDelivery, replaceScheduledReminders } from "./reminderService";

let queue: Promise<void> = Promise.resolve();
let hasWaitingSync = false;

async function replaceSchedule(): Promise<void> {
  const delivery = await readReminderDelivery();
  const store = useAppStore.getState();
  store.setReminderDelivery(delivery);
  const { preset } = reminderRepository.getState();
  // The choice stays stored while the OS blocks reminders, so they return with the permission.
  if (preset === "off" || delivery !== "allowed") {
    await replaceScheduledReminders([]);
    return;
  }
  const now = new Date();
  await replaceScheduledReminders(
    buildReminderPlan({
      preset,
      now,
      hasPracticedToday: reminderRepository.hasPracticedOn(now),
      hasLearnedWords: analyticsRepository.hasLearnedWord(),
      isSpeakingEnabled: store.scriptSpeakingMode !== "silent" && !store.reviewSilentMode,
    })
  );
}

/**
 * Rebuilds the schedule from the database. Runs one at a time and never throws: reminders may
 * fail, learning may not. Calls that arrive while one is waiting share that run.
 */
export function syncReminders(): Promise<void> {
  resetLocalTimeZoneCache();
  if (hasWaitingSync) return queue;
  hasWaitingSync = true;
  queue = queue.then(async () => {
    hasWaitingSync = false;
    try {
      await replaceSchedule();
    } catch (err) {
      console.warn("Failed to sync practice reminders:", err);
    }
  });
  return queue;
}

/** Stores the learner's choice; the store subscription below replaces the schedule. */
export function saveReminderPreset(preset: ReminderPreset): boolean {
  try {
    useAppStore.getState().setReminder(reminderRepository.savePreset(preset));
    return true;
  } catch (err) {
    console.warn("Failed to persist the reminder choice:", err);
    return false;
  }
}

/** Keeps the schedule current from app start until the returned function is called. */
export function startReminderSync(): () => void {
  setSessionCompletedListener(() => void syncReminders());
  const unsubscribeStore = useAppStore.subscribe((state, previous) => {
    if (
      state.reminder !== previous.reminder ||
      state.scriptSpeakingMode !== previous.scriptSpeakingMode ||
      state.reviewSilentMode !== previous.reviewSilentMode
    ) {
      void syncReminders();
    }
  });
  const appState = AppState.addEventListener("change", (nextState) => {
    // Leaving also counts: a failed exam or a half-finished session never reports as completed.
    if (nextState === "active" || nextState === "background") void syncReminders();
  });
  void syncReminders();
  return () => {
    setSessionCompletedListener(null);
    unsubscribeStore();
    appState.remove();
  };
}
