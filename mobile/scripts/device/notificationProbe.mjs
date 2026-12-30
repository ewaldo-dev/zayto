/** Reads what Android really planned and shows; the parsers are pure and unit tested. */

import { APP_ID } from "./deviceConstants.mjs";

export const NOTIFICATION_STORE_PATH = `/data/data/${APP_ID}/shared_prefs/expo.modules.notifications.SharedPreferencesNotificationsStore.xml`;
const REMINDER_ID = /practice-reminder-(\d+)/;

const byNumber = (a, b) => a - b;

/** "+1h0m30s0ms" as milliseconds. */
export function parseDuration(text) {
  const unitMs = { d: 86400000, h: 3600000, m: 60000, s: 1000, ms: 1 };
  let total = 0;
  for (const [, amount, unit] of text.matchAll(/(\d+)(ms|d|h|m|s)/g)) {
    total += Number(amount) * unitMs[unit];
  }
  return total;
}

/** Trigger times in the store of expo-notifications, which also survives a reboot. */
export function parseStoredReminders(xml) {
  const ids = [...xml.matchAll(/name="notification_request-([^"]+)"/g)].map((match) => match[1]);
  const unknown = ids.filter((id) => !/^practice-reminder-\d+$/.test(id));
  if (unknown.length > 0) throw new Error(`Unexpected scheduled notifications: ${unknown}`);
  return ids.map((id) => Number(REMINDER_ID.exec(id)[1])).sort(byNumber);
}

/** Notification alarms of the app, with the period in which Android may deliver them. */
export function parseReminderAlarms(dump) {
  const pattern =
    /RTC_WAKEUP #\d+: Alarm\{\S+ type 0 origWhen (\d+) [^}]*com\.zayto\.app\}\s+tag=\S*NOTIFICATION_EVENT\s+type=RTC_WAKEUP [^\n]*?window=(\S+)/g;
  return [...dump.matchAll(pattern)]
    .map(([, epoch, window]) => ({ epochMs: Number(epoch), windowMs: parseDuration(window) }))
    .sort((a, b) => a.epochMs - b.epochMs);
}

/** Reminders in the notification shade. Skips the group header that Android adds itself. */
export function parsePostedReminders(dump) {
  const list = dump.split(/^\s*(?:mArchive|Snoozed|mSnoozed)/m)[0];
  return list
    .split(/^ {4}NotificationRecord\(/m)
    .slice(1)
    .filter((record) => record.includes(`pkg=${APP_ID} `) && /tag=practice-reminder-/.test(record))
    .map((record) => ({
      epochMs: Number(REMINDER_ID.exec(record)[1]),
      title: /android\.title=\w+ \((.*)\)\r?$/m.exec(record)?.[1] ?? "",
      body: /android\.text=\w+ \((.*)\)\r?$/m.exec(record)?.[1] ?? "",
    }))
    .sort((a, b) => a.epochMs - b.epochMs);
}

export function createNotificationProbe(device) {
  return {
    stored: () =>
      parseStoredReminders(device.shell(`cat ${NOTIFICATION_STORE_PATH} 2>/dev/null || true`)),
    alarms: () => parseReminderAlarms(device.shell("dumpsys alarm")),
    posted: () => parsePostedReminders(device.shell("dumpsys notification --noredact")),
  };
}
