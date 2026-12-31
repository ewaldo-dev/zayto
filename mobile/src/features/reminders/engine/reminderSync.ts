import { AppState } from "react-native";
import {
  analyticsRepository,
  reminderRepository,
  ReminderPreset,
} from "../../../core/db/repositories";
import { toLocalIsoDate } from "../../../core/utils/localDate";
import { resetLocalTimeZoneCache } from "../../../core/utils/localTimeZone";
import { setSessionCompletedListener } from "../../../engine/tracker";
import { useAppStore } from "../../../store/useAppStore";
import { buildReminderPlan, hasReminderTimePassedToday } from "../model/reminderPlanModel";
import {
  dismissDeliveredReminders,
  readReminderDelivery,
  replaceScheduledReminders,
} from "./reminderService";

let queue: Promise<void> = Promise.resolve();
let hasWaitingSync = false;

async function replaceSchedule(): Promise<void> {
  const delivery = await readReminderDelivery();
  const store = useAppStore.getState();
  store.setReminderDelivery(delivery);
  const { preset, quietDateIso } = reminderRepository.getState();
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
      todayXp: reminderRepository.getXpOn(now),
      dailyGoalXp: store.dailyGoalXp,
      hasLearnedWords: analyticsRepository.hasLearnedWord(),
      isSpeakingEnabled: store.scriptSpeakingMode !== "silent" && !store.reviewSilentMode,
      quietDateIso,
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

/** Separate from the schedule: a failure here must not stop the planning. */
async function clearDeliveredReminders(): Promise<void> {
  try {
    await dismissDeliveredReminders();
  } catch (err) {
    console.warn("Failed to clear delivered reminders:", err);
  }
}

/**
 * Stores the learner's choice; the store subscription below replaces the schedule. When the time of
 * the old choice already passed today, the rest of the day stays quiet: one reminder a day.
 */
export function saveReminderPreset(preset: ReminderPreset): boolean {
  try {
    const now = new Date();
    const current = reminderRepository.getState();
    const isChanged = preset !== current.preset;
    const hadReminderToday =
      isChanged && hasReminderTimePassedToday(current.preset, current.presetSinceMs ?? 0, now);
    useAppStore.getState().setReminder(
      reminderRepository.savePreset(preset, {
        presetSinceMs: isChanged ? now.getTime() : current.presetSinceMs,
        quietDateIso: hadReminderToday ? toLocalIsoDate(now) : current.quietDateIso,
      })
    );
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
      state.dailyGoalXp !== previous.dailyGoalXp ||
      state.scriptSpeakingMode !== previous.scriptSpeakingMode ||
      state.reviewSilentMode !== previous.reviewSilentMode
    ) {
      void syncReminders();
    }
  });
  const appState = AppState.addEventListener("change", (nextState) => {
    if (nextState === "active") void clearDeliveredReminders();
    // Leaving also counts: a failed exam or a half-finished session never reports as completed.
    if (nextState === "active" || nextState === "background") void syncReminders();
  });
  void clearDeliveredReminders();
  void syncReminders();
  return () => {
    setSessionCompletedListener(null);
    unsubscribeStore();
    appState.remove();
  };
}
