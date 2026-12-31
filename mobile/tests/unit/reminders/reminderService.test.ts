import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import {
  dismissDeliveredReminders,
  readReminderDelivery,
  replaceScheduledReminders,
  requestReminderDelivery,
  subscribeToReminderTaps,
} from "../../../src/features/reminders/engine/reminderService";
import { GOAL_REMINDER_BODIES_NL } from "../../../src/features/reminders/model/reminderMessages";
import type { PlannedReminder } from "../../../src/features/reminders/model/reminderPlanModel";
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
    jest.useFakeTimers({ now: new Date(2026, 11, 29, 10, 0), doNotFake: ["nextTick"] });
    jest.clearAllMocks();
    Platform.OS = "android";
  });
  afterAll(() => {
    jest.useRealTimers();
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

  describe("replaceScheduledReminders", () => {
    const reminder = (day: number, body = "B"): PlannedReminder => {
      const date = new Date(2027, 0, day, 20, 30);
      return { id: `practice-reminder-${date.getTime()}`, date, title: "T", body };
    };
    const scheduledIds = (...ids: string[]) =>
      api.getAllScheduledNotificationsAsync.mockResolvedValueOnce(
        ids.map((identifier) => ({
          identifier,
          content: { title: "T", body: "B" },
        })) as Notifications.NotificationRequest[]
      );

    // The last applied plan lives in the module, so every test starts from an empty one.
    beforeEach(async () => {
      await replaceScheduledReminders([reminder(31)]);
      await replaceScheduledReminders([]);
      jest.clearAllMocks();
    });

    test("removes outdated reminders, also with old ids, and keeps everything else", async () => {
      const [first, second] = [reminder(1), reminder(2)];
      scheduledIds("practice-reminder-20820", first.id, "other-app-feature");
      await replaceScheduledReminders([first, second]);
      expect(api.cancelScheduledNotificationAsync.mock.calls).toEqual([
        ["practice-reminder-20820"],
      ]);
      expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
      expect(api.scheduleNotificationAsync).toHaveBeenCalledWith({
        identifier: first.id,
        content: { title: "T", body: "B" },
        trigger: { type: "date", date: first.date, channelId: "practice-reminders" },
      });
    });

    test("plans again after a move to another time zone, unless the times stay the same", async () => {
      // 20:30 in Amsterdam and Berlin is one moment; in New York it is another.
      const at = (iso: string): PlannedReminder => {
        const date = new Date(iso);
        return { id: `practice-reminder-${date.getTime()}`, date, title: "T", body: "B" };
      };
      const amsterdam = at("2027-03-24T20:30:00+01:00");
      const newYork = at("2027-03-24T20:30:00-04:00");
      await replaceScheduledReminders([amsterdam]);
      await replaceScheduledReminders([at("2027-03-24T20:30:00+01:00")]);
      expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(1);

      scheduledIds(amsterdam.id);
      await replaceScheduledReminders([newYork]);
      expect(api.cancelScheduledNotificationAsync.mock.calls).toEqual([[amsterdam.id]]);
      expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
    });

    test("does nothing for an unchanged plan, but follows a new text for the same time", async () => {
      await replaceScheduledReminders([reminder(1)]);
      await replaceScheduledReminders([reminder(1)]);
      expect(api.getAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
      expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
      await replaceScheduledReminders([reminder(1, "New")]);
      expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
    });

    describe("at 20:35, before Android delivered the reminder of 20:30", () => {
      const [today, tomorrow] = [reminder(1), reminder(2)];
      const lateNow = new Date(2027, 0, 1, 20, 35);

      beforeEach(async () => {
        await replaceScheduledReminders([today, tomorrow]);
        jest.clearAllMocks();
        jest.setSystemTime(lateNow);
      });

      test("keeps it with its old text when 40 of 60 XP changes the plan", async () => {
        scheduledIds(today.id, tomorrow.id);
        await replaceScheduledReminders([
          { ...today, title: "Nog 20 XP tot je dagdoel." },
          tomorrow,
        ]);
        expect(api.getAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
        expect(api.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
        expect(api.scheduleNotificationAsync.mock.calls.map(([r]) => r.identifier)).toEqual([
          tomorrow.id,
        ]);
      });

      test.each([
        ["Nog 15 XP tot je dagdoel.", 1],
        ["Nog 5 XP tot je dagdoel.", 0],
      ])("with the pending text %s it cancels %i reminders", async (title, cancelled) => {
        const body = GOAL_REMINDER_BODIES_NL[0];
        api.getAllScheduledNotificationsAsync.mockResolvedValueOnce([
          { identifier: today.id, content: { title, body } },
          // A coming reminder is replaced under its own id, so it never needs to be cancelled.
          { identifier: tomorrow.id, content: { title: "Nog 1 XP tot je dagdoel.", body } },
        ] as Notifications.NotificationRequest[]);
        await replaceScheduledReminders([
          { ...today, title: "Nog 5 XP tot je dagdoel.", body },
          tomorrow,
        ]);
        expect(api.cancelScheduledNotificationAsync.mock.calls).toEqual(
          cancelled ? [[today.id]] : []
        );
      });

      test("cancels it once its id leaves the plan", async () => {
        scheduledIds(today.id, tomorrow.id);
        await replaceScheduledReminders([tomorrow]);
        expect(api.cancelScheduledNotificationAsync.mock.calls).toEqual([[today.id]]);
      });

      test("cancels everything when reminders are turned off", async () => {
        scheduledIds(today.id, tomorrow.id);
        await replaceScheduledReminders([]);
        expect(api.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(2);
      });
    });

    test("never schedules a past time when reminders are turned on at 21:00", async () => {
      jest.setSystemTime(new Date(2027, 0, 1, 21, 0));
      await replaceScheduledReminders([reminder(1), reminder(2)]);
      expect(api.scheduleNotificationAsync.mock.calls.map(([r]) => r.identifier)).toEqual([
        reminder(2).id,
      ]);
    });

    test("schedules everything again after a failure halfway", async () => {
      const plan = Array.from({ length: 14 }, (_, index) => reminder(index + 1));
      for (let index = 0; index < 7; index++) {
        api.scheduleNotificationAsync.mockResolvedValueOnce("id");
      }
      api.scheduleNotificationAsync.mockRejectedValueOnce(new Error("native"));
      await expect(replaceScheduledReminders(plan)).rejects.toThrow("native");
      expect(api.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
      api.scheduleNotificationAsync.mockClear();
      await replaceScheduledReminders(plan);
      expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(14);
    });
  });

  test("clears only delivered practice reminders", async () => {
    api.getPresentedNotificationsAsync.mockResolvedValueOnce(
      ["practice-reminder-1", "other-app-feature", "practice-reminder-2"].map((identifier) => ({
        request: { identifier },
      })) as Notifications.Notification[]
    );
    await dismissDeliveredReminders();
    expect(api.dismissNotificationAsync.mock.calls).toEqual([
      ["practice-reminder-1"],
      ["practice-reminder-2"],
    ]);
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
    await webService.dismissDeliveredReminders();
    webService.subscribeToReminderTaps()();
    expect(api.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});
