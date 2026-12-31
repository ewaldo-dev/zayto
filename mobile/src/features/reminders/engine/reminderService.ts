import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { AndroidImportance, IosAuthorizationStatus } from "expo-notifications";
import type { ReminderDelivery } from "../../../store/useAppStore";
import {
  isOutdatedGoalReminder,
  PlannedReminder,
  REMINDER_ID_PREFIX,
} from "../model/reminderPlanModel";

const CHANNEL_ID = "practice-reminders";

// Set once at startup: a reminder that comes due while the learner is in the app stays silent.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: false,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** Android shows no permission prompt until a channel exists. */
async function ensureChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Oefenherinneringen",
    importance: AndroidImportance.DEFAULT,
    showBadge: false,
  });
}

/** Reads what the OS allows now. Switching off only the reminder channel also counts as blocked. */
export async function readReminderDelivery(): Promise<ReminderDelivery> {
  const permission = await Notifications.getPermissionsAsync();
  const iosStatus = permission.ios?.status;
  const isGranted =
    permission.granted ||
    iosStatus === IosAuthorizationStatus.AUTHORIZED ||
    iosStatus === IosAuthorizationStatus.PROVISIONAL;
  if (!isGranted) return permission.canAskAgain ? "askable" : "blocked";
  if (Platform.OS === "android") {
    const channel = await Notifications.getNotificationChannelAsync(CHANNEL_ID);
    if (channel?.importance === AndroidImportance.NONE) return "blocked";
  }
  return "allowed";
}

/** Opens the OS prompt when it is still available. Only call this after a learner's tap. */
export async function requestReminderDelivery(): Promise<ReminderDelivery> {
  await ensureChannel();
  const current = await readReminderDelivery();
  if (current !== "askable") return current;
  await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return readReminderDelivery();
}

/** Contents of the last fully scheduled plan, or `null` while the OS schedule is unknown. */
let appliedPlanKey: string | null = null;

/**
 * Makes the OS schedule equal to `plan`. Only removes reminders that are not in the plan, and
 * scheduling an existing id replaces it, so an interrupted run never leaves an empty schedule.
 * A planned time that has passed is left as it is: Android may still deliver it, and scheduling it
 * again, for example with a new text, would remove it. It is cancelled when it names an outdated
 * amount of XP: the learner was just in the app, so silence is better than a wrong number.
 */
export async function replaceScheduledReminders(plan: readonly PlannedReminder[]): Promise<void> {
  const planKey = JSON.stringify(plan);
  if (planKey === appliedPlanKey) return;
  appliedPlanKey = null;

  const plannedById = new Map(plan.map((reminder) => [reminder.id, reminder]));
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const { identifier, content } of scheduled) {
    if (!identifier.startsWith(REMINDER_ID_PREFIX)) continue;
    const planned = plannedById.get(identifier);
    const isOutdated =
      planned !== undefined &&
      planned.date.getTime() <= Date.now() &&
      isOutdatedGoalReminder(content, planned);
    if (!planned || isOutdated) {
      await Notifications.cancelScheduledNotificationAsync(identifier);
    }
  }
  if (plan.length > 0) await ensureChannel();
  for (const { id, date, title, body } of plan) {
    if (date.getTime() <= Date.now()) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId: CHANNEL_ID,
      },
    });
  }
  appliedPlanKey = planKey;
}

/** Clears reminders that are still in the notification shade; the learner is in the app now. */
export async function dismissDeliveredReminders(): Promise<void> {
  const delivered = await Notifications.getPresentedNotificationsAsync();
  for (const { request } of delivered) {
    if (request.identifier.startsWith(REMINDER_ID_PREFIX)) {
      await Notifications.dismissNotificationAsync(request.identifier);
    }
  }
}

let lastHandledTapId: string | null = null;

/** Reports each tapped reminder once, including the one that started the app. */
export function subscribeToReminderTaps(onTap: () => void): () => void {
  const handle = (response: Notifications.NotificationResponse | null) => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const { identifier } = response.notification.request;
    if (!identifier.startsWith(REMINDER_ID_PREFIX) || identifier === lastHandledTapId) return;
    lastHandledTapId = identifier;
    Notifications.clearLastNotificationResponse();
    onTap();
  };
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  handle(Notifications.getLastNotificationResponse());
  return () => subscription.remove();
}
