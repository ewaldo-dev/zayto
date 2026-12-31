import type { ReminderDelivery } from "../../../store/useAppStore";

/** The web build has no scheduled local notifications, so every call is a quiet no-op. */
export async function readReminderDelivery(): Promise<ReminderDelivery> {
  return "blocked";
}

export async function requestReminderDelivery(): Promise<ReminderDelivery> {
  return "blocked";
}

export async function replaceScheduledReminders(): Promise<void> {}

export async function dismissDeliveredReminders(): Promise<void> {}

export function subscribeToReminderTaps(): () => void {
  return () => {};
}
