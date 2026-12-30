import { transformSync } from "@babel/core";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

interface ClockModule {
  toEpochMs: (local: string, timeZone?: string) => number;
  dailyEpochs: (
    firstLocal: string,
    count: number,
    options?: { timeZone?: string; stepDays?: number }
  ) => number[];
}

interface ProbeModule {
  parseDuration: (text: string) => number;
  parseStoredReminders: (xml: string) => number[];
  parseReminderAlarms: (dump: string) => { epochMs: number; windowMs: number }[];
  parsePostedReminders: (dump: string) => { epochMs: number; title: string; body: string }[];
}

function loadScript<T>(file: string): T {
  const scriptPath = path.resolve(__dirname, "../../../scripts/device", file);
  const transformed = transformSync(fs.readFileSync(scriptPath, "utf8"), {
    filename: scriptPath,
    babelrc: false,
    configFile: false,
    plugins: ["@babel/plugin-transform-modules-commonjs"],
  });
  const exports = {};
  vm.runInNewContext(transformed?.code ?? "", {
    exports,
    require: (name: string) => loadScript(name),
    Error,
    Number,
    Date,
    Intl,
    Math,
    Array,
  });
  return exports as T;
}

const clock = loadScript<ClockModule>("deviceClock.mjs");
const probe = loadScript<ProbeModule>("notificationProbe.mjs");
const iso = (epochs: number[]) => epochs.map((epoch) => new Date(epoch).toISOString());

describe("emulator clock", () => {
  test("converts wall clock times in the test zone and abroad", () => {
    expect(iso([clock.toEpochMs("2027-03-24 20:30")])).toEqual(["2027-03-24T19:30:00.000Z"]);
    expect(iso([clock.toEpochMs("2027-03-24 20:30", "America/New_York")])).toEqual([
      "2027-03-25T00:30:00.000Z",
    ]);
    expect(() => clock.toEpochMs("tomorrow")).toThrow(/YYYY-MM-DD HH:MM/);
  });

  test("keeps the local time across both clock changes", () => {
    expect(iso([...clock.dailyEpochs("2027-03-27 16:30", 2)])).toEqual([
      "2027-03-27T15:30:00.000Z",
      "2027-03-28T14:30:00.000Z",
    ]);
    expect(iso([...clock.dailyEpochs("2027-10-24 16:30", 2, { stepDays: 7 })])).toEqual([
      "2027-10-24T14:30:00.000Z",
      "2027-10-31T15:30:00.000Z",
    ]);
  });
});

/** Shortened from real output of the Android 15 emulator. */
describe("notification output", () => {
  test("reads the stored reminders in order and refuses unknown ones", () => {
    const entry = (id: string) => `<string name="notification_request-${id}">rO0ABX</string>`;
    const xml = `<map>${entry("practice-reminder-1798745400000")}\n${entry("practice-reminder-1798659000000")}</map>`;
    expect([...probe.parseStoredReminders(xml)]).toEqual([1798659000000, 1798745400000]);
    expect([...probe.parseStoredReminders("")]).toEqual([]);
    expect(() => probe.parseStoredReminders(entry("practice-reminder-2026-12-30"))).toThrow(
      /Unexpected scheduled/
    );
  });

  test("reads alarms of the app with their delivery window", () => {
    const alarm = (app: string, tag: string) =>
      [
        `    RTC_WAKEUP #36: Alarm{abe919f type 0 origWhen 1798659000000 whenElapsed 76250319 ${app}}`,
        `      tag=*walarm*:${tag}`,
        "      type=RTC_WAKEUP origWhen=2026-12-30 20:30:00.000 window=+1h0m0s0ms repeatInterval=0",
      ].join("\n");
    const dump = [
      alarm("com.zayto.app", "expo.modules.notifications.NOTIFICATION_EVENT"),
      alarm("com.other.app", "expo.modules.notifications.NOTIFICATION_EVENT"),
      alarm("com.zayto.app", "androidx.work.SOMETHING"),
    ].join("\n");
    expect(JSON.parse(JSON.stringify(probe.parseReminderAlarms(dump)))).toEqual([
      { epochMs: 1798659000000, windowMs: 3600000 },
    ]);
    expect(probe.parseDuration("+1d2h3m4s5ms")).toBe(93784005);
  });

  test("reads shown reminders without the group header of Android", () => {
    const record = (tag: string, app = "com.zayto.app") =>
      [
        `    NotificationRecord(0x0b0ff3fc: pkg=${app} user=UserHandle{0} id=0 tag=${tag} importance=3`,
        "            extras={",
        "                android.title=String (Welke letters ken je nog?)",
        "                android.text=String (Fris ze in een paar minuten op.)",
      ].join("\n");
    const dump = [
      "  Notification List:",
      record("practice-reminder-1798659000000"),
      record("ranker_group"),
      record("practice-reminder-1798659000000", "com.other.app"),
    ].join("\n");
    expect(JSON.parse(JSON.stringify(probe.parsePostedReminders(dump)))).toEqual([
      {
        epochMs: 1798659000000,
        title: "Welke letters ken je nog?",
        body: "Fris ze in een paar minuten op.",
      },
    ]);
  });
});
