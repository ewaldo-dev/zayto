import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import {
  readReminderDelivery,
  replaceScheduledReminders,
  requestReminderDelivery,
  subscribeToReminderTaps,
} from "../../../src/features/reminders/engine/reminderService";
import * as webService from "../../../src/features/reminders/engine/reminderService.web";

const api = jest.mocked(Notifications);
const handlerCalls = api.setNotificationHandler.mock.calls.slice();
const originalOs = Platform.OS;

function permission(granted: boolean, canAskAgain = true) {
  return { granted, canAskAgain } as Notifications.NotificationPermissionsStatus;
}

function tap(identifier: string, actionIdentifier = "default") {
  return {
    actionIdentifier,
    notification: { request: { identifier } },
  } as Notifications.NotificationResponse;
}

describe("reminderService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Platform.OS = "android";
  });
  afterAll(() => {
    Platform.OS = originalOs;
  });

  test("silences reminders in the foreground with one handler set at load", async () => {
    expect(handlerCalls).toHaveLength(1);
    const behavior = await handlerCalls[0][0]?.handleNotification({} as Notifications.Notification);
    expect(behavior).toEqual({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false,
    });
  });

  test("creates the Android channel before the OS prompt", async () => {
    api.getPermissionsAsync
      .mockResolvedValueOnce(permission(false))
      .mockResolvedValueOnce(permission(true));
    await expect(requestReminderDelivery()).resolves.toBe("allowed");
    expect(api.setNotificationChannelAsync.mock.invocationCallOrder[0]).toBeLessThan(
      api.requestPermissionsAsync.mock.invocationCallOrder[0]
    );
  });

  test("does not open a prompt when the answer is already known", async () => {
    api.getPermissionsAsync.mockResolvedValue(permission(false, false));
    await expect(requestReminderDelivery()).resolves.toBe("blocked");
    expect(api.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  test("treats a switched-off channel as blocked", async () => {
    api.getPermissionsAsync.mockResolvedValue(permission(true));
    api.getNotificationChannelAsync.mockResolvedValueOnce({
      importance: AndroidImportance.NONE,
    } as Notifications.NotificationChannel);
    await expect(readReminderDelivery()).resolves.toBe("blocked");
  });

  test("clears the old schedule before adding dated reminders", async () => {
    const date = new Date(2027, 0, 1, 20, 30);
    await replaceScheduledReminders([{ id: "practice-reminder-1", date, title: "T", body: "B" }]);
    expect(api.scheduleNotificationAsync).toHaveBeenCalledWith({
      identifier: "practice-reminder-1",
      content: { title: "T", body: "B" },
      trigger: { type: "date", date, channelId: "practice-reminders" },
    });
    expect(api.cancelAllScheduledNotificationsAsync.mock.invocationCallOrder[0]).toBeLessThan(
      api.scheduleNotificationAsync.mock.invocationCallOrder[0]
    );
  });

  test("reports a tap once, also after a cold start and a remount", () => {
    const onTap = jest.fn();
    api.getLastNotificationResponse.mockReturnValue(tap("practice-reminder-7"));
    const stop = subscribeToReminderTaps(onTap);
    stop();
    subscribeToReminderTaps(onTap);
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(api.clearLastNotificationResponse).toHaveBeenCalledTimes(1);

    const listener = api.addNotificationResponseReceivedListener.mock.lastCall?.[0];
    listener?.(tap("practice-reminder-7"));
    listener?.(tap("something-else"));
    expect(onTap).toHaveBeenCalledTimes(1);
    listener?.(tap("practice-reminder-8"));
    expect(onTap).toHaveBeenCalledTimes(2);
  });

  test("does nothing on web", async () => {
    await expect(webService.requestReminderDelivery()).resolves.toBe("blocked");
    await webService.replaceScheduledReminders();
    webService.subscribeToReminderTaps()();
    expect(api.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});
