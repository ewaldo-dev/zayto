import fs from "node:fs";
import path from "node:path";
import { runMaestroFlow } from "../verify/android-driver.mjs";
import { createDeviceClock } from "./deviceClock.mjs";
import { APK_PROPERTY, APP_ID, MARKER_PROPERTY } from "./deviceConstants.mjs";
import { createDeviceShell, seedEmulator, startApp } from "./emulatorSeeder.mjs";
import { createNotificationProbe, NOTIFICATION_STORE_PATH } from "./notificationProbe.mjs";
import { findUiTarget, parseUiNodes } from "./uiDump.mjs";

const PERMISSION = "android.permission.POST_NOTIFICATIONS";
const CHANNEL_ID = "practice-reminders";
/** Android treats an app as open for 0.7 seconds after it left the screen. */
const BACKGROUND_DELAY_MS = 1500;
const AFTER_WINDOW_MS = 2 * 60 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const describeTimes = (epochs) =>
  epochs.map((ms) => new Date(ms).toISOString()).join(", ") || "none";

/** Polls until `read()` satisfies `isDone`; the last value goes into the error. */
export async function waitFor(label, read, isDone, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  let last;
  for (;;) {
    last = read();
    if (isDone(last)) return last;
    if (Date.now() > deadline) {
      throw new Error(`Timed out waiting for ${label}. Last value: ${JSON.stringify(last)}`);
    }
    await sleep(300);
  }
}

/** Actions and assertions for one reminder scenario on the disposable emulator. */
export function createReminderDevice({ adb, serial, seeds, flowDir, outDir, apkPath }) {
  const device = createDeviceShell(adb, serial);
  const clock = createDeviceClock(device);
  const probe = createNotificationProbe(device);
  const pid = () => device.shell(`pidof ${APP_ID} || true`);
  const alarmTimes = () => probe.alarms().map(({ epochMs }) => epochMs);

  /** Empty when Android could not read the screen; never the result of an earlier read. */
  const readUi = () => {
    device.shell(
      "rm -f /data/local/tmp/ui.xml; uiautomator dump /data/local/tmp/ui.xml >/dev/null 2>&1 || true"
    );
    return device.shell("cat /data/local/tmp/ui.xml 2>/dev/null || true");
  };

  /** Only one program can read the screen: Maestro's helper would block `uiautomator`. */
  const stopMaestroHelper = () => {
    device.shell("am force-stop dev.mobile.maestro; am force-stop dev.mobile.maestro.test");
  };

  const readNodes = () => parseUiNodes(readUi());
  const tap = ({ x, y }) => device.shell(`input tap ${x} ${y}`);

  const t = {
    device,
    clock,
    probe,

    /** Empties alarms, shade, and permission in under a second; `pm clear` would re-import the DB. */
    async prepare({ seed, at, permission = "granted" }) {
      device.shell(`am force-stop ${APP_ID}`);
      device.shell(`rm -f ${NOTIFICATION_STORE_PATH}`);
      device.shell(`pm revoke ${APP_ID} ${PERMISSION}`);
      device.shell(`pm clear-permission-flags ${APP_ID} ${PERMISSION} user-set user-fixed`);
      if (permission === "granted") device.shell(`pm grant ${APP_ID} ${PERMISSION}`);
      clock.set(at);
      await seedEmulator({ adb, serial, seed: seeds.get(seed), keepBackups: false });

      const leftovers = [...probe.stored(), ...alarmTimes(), ...probe.posted()];
      if (leftovers.length > 0) throw new Error(`Preparation left ${leftovers.length} reminders.`);
      const isGranted = device
        .shell(`dumpsys package ${APP_ID}`)
        .includes(`${PERMISSION}: granted=true`);
      if (isGranted !== (permission === "granted")) throw new Error("Wrong permission at start.");
    },

    /** Opens the app like its icon does, so a running app keeps its screen. */
    async openApp({ expect = /Leerpad/ } = {}) {
      startApp(device);
      await t.waitForText(expect, 45000);
    },

    async goHome() {
      device.shell("input keyevent HOME");
      await sleep(BACKGROUND_DELAY_MS);
    },

    /** Like swiping the app away: the process ends, but unlike `force-stop` the alarms stay. */
    async closeApp() {
      await t.goHome();
      await waitFor(
        "the app process to end",
        () => {
          device.shell(`am kill ${APP_ID}`);
          return pid();
        },
        (value) => value === ""
      );
    },

    /**
     * Reopens the app from a new task. Android 15 sends BOOT_COMPLETED again whenever the task of
     * the first start after a forced stop returns, and Expo then drops reminders that are due.
     */
    async leaveFirstStart() {
      await t.closeApp();
      const tasks = device.shell("am stack list").matchAll(/taskId=(\d+): com\.zayto\.app/g);
      for (const [, taskId] of tasks) device.shell(`am stack remove ${taskId}`);
      await t.openApp();
      await t.closeApp();
    },

    openLink(url) {
      device.shell(`am start -a android.intent.action.VIEW -d '${url}' ${APP_ID} >/dev/null`);
    },

    /** Both the stored requests and the Android alarms must match exactly. */
    async expectScheduled(epochs) {
      const expected = JSON.stringify(epochs);
      try {
        await waitFor(
          "schedule",
          () => [probe.stored(), alarmTimes()],
          (lists) => lists.every((list) => JSON.stringify(list) === expected)
        );
      } catch {
        throw new Error(
          `Expected schedule: ${describeTimes(epochs)}\nStored: ${describeTimes(probe.stored())}` +
            `\nAlarms: ${describeTimes(alarmTimes())}`
        );
      }
    },

    /** Goes past the delivery window: Android may deliver inexact alarms up to an hour late. */
    async jumpPast(epochMs) {
      const alarm = probe.alarms().find((entry) => entry.epochMs === epochMs);
      clock.setEpoch(epochMs + (alarm?.windowMs ?? 60 * 60 * 1000) + AFTER_WINDOW_MS);
      await waitFor("due alarms to fire", alarmTimes, (times) =>
        times.every((time) => time > epochMs)
      );
    },

    /** Past a moment at which nothing may be planned or shown. */
    async jumpToSilence(epochMs) {
      clock.setEpoch(epochMs + 60 * 60 * 1000 + AFTER_WINDOW_MS);
      await t.expectSilence();
    },

    async expectPosted(epochs) {
      const expected = JSON.stringify(epochs);
      const posted = await waitFor(
        `reminders ${describeTimes(epochs)}`,
        probe.posted,
        (list) => JSON.stringify(list.map(({ epochMs }) => epochMs)) === expected
      );
      return posted;
    },

    /** Silence needs time to be proven: a late notification must fail the scenario. */
    async expectSilence(knownEpochs = []) {
      await sleep(3000);
      const times = probe.posted().map(({ epochMs }) => epochMs);
      if (JSON.stringify(times) !== JSON.stringify(knownEpochs)) {
        throw new Error(`Expected silence, but found reminders: ${describeTimes(times)}`);
      }
    },

    async waitForText(pattern, timeoutMs = 20000) {
      const matches = () =>
        readNodes().flatMap(({ text, description }) => [text, description].filter(Boolean));
      return waitFor(
        `text ${pattern}`,
        matches,
        (texts) => texts.some((text) => pattern.test(text)),
        timeoutMs
      );
    },

    readNodes,
    tap,

    /** The first of `patterns` that shows up. */
    waitForNode: (patterns, timeoutMs = 20000) =>
      waitFor(
        patterns.join(" or "),
        () => findUiTarget(readNodes(), patterns),
        Boolean,
        timeoutMs
      ),

    async tapOn(patterns, timeoutMs) {
      const target = await t.waitForNode(patterns, timeoutMs);
      tap(target);
      return target;
    },

    /**
     * Plays the short round for one letter and closes what comes over its result, of which it returns
     * the button ids. It always passes and arms the offers like a lesson.
     * One screen read per step: the order varies, and Maestro waits seconds for each missed `when`.
     */
    async playRound() {
      const finish = /^Terug naar voortgang$/;
      const cover = /^(level-up|streak-moment)-continue-btn$/;
      const steps = [
        cover,
        finish,
        /^(Volgende|Bekijk resultaat)$/,
        /^Kan nu niet schrijven$/,
        /^script-option-0$/,
      ];
      t.openLink("zayto://alphabet/lesson/weak?mode=weak&itemId=alpha_01_a");
      await t.waitForNode([/^script-option-0$/]);
      const closed = [];
      for (let step = 0; step < 30; step += 1) {
        const target = await t.tapOn(steps);
        if (target.pattern === finish) return closed;
        if (target.pattern === cover) closed.push(target.id);
      }
      throw new Error("The practice round did not end within 30 steps.");
    },

    /** Sets the XP of one local day. Only while the app is closed: it does not see the change. */
    setXp(dateIso, xp) {
      if (pid() !== "") throw new Error("Close the app before changing its XP.");
      device.query(
        `INSERT INTO daily_activity (date_iso, xp_earned) VALUES ('${dateIso}', ${xp}) ` +
          "ON CONFLICT(date_iso) DO UPDATE SET xp_earned = excluded.xp_earned"
      );
    },

    readReminderState() {
      const json = device.query("SELECT value FROM app_meta WHERE key = 'practice_reminder_state'");
      return json === "" ? null : JSON.parse(json);
    },

    setPermission(isGranted) {
      device.shell(`pm ${isGranted ? "grant" : "revoke"} ${APP_ID} ${PERMISSION}`);
    },

    /** Uses the switch on Android's own channel screen; there is no shell command for it. */
    async toggleChannel(isOn) {
      device.shell(
        "am start -a android.settings.CHANNEL_NOTIFICATION_SETTINGS " +
          `--es android.provider.extra.APP_PACKAGE ${APP_ID} ` +
          `--es android.provider.extra.CHANNEL_ID ${CHANNEL_ID} --activity-clear-task >/dev/null`
      );
      const readSwitch = () =>
        /<node [^>]*resource-id="android:id\/switch_widget"[^>]*checked="(\w+)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(
          readUi()
        );
      const found = await waitFor("the channel switch", readSwitch, Boolean);
      if ((found[1] === "true") === isOn) throw new Error("The channel switch is already set.");
      const [left, top, right, bottom] = found.slice(2).map(Number);
      device.shell(`input tap ${(left + right) / 2} ${(top + bottom) / 2}`);
      await waitFor("the channel to change", readSwitch, (next) => next?.[1] === String(isOn));
    },

    forceStop: () => device.shell(`am force-stop ${APP_ID}`),
    clearApp: () => device.shell(`pm clear ${APP_ID}`),
    updateApp: () => device.run("install", "-r", apkPath),

    /** A real restart. The debug properties and root are gone after it, so they are set again. */
    async reboot() {
      const props = [MARKER_PROPERTY, APK_PROPERTY].map((name) => [
        name,
        device.shell(`getprop ${name}`),
      ]);
      const bootId = device.shell("cat /proc/sys/kernel/random/boot_id");
      device.run("reboot");
      await waitFor(
        "the emulator to restart",
        () => {
          try {
            return [
              device.shell("cat /proc/sys/kernel/random/boot_id"),
              device.shell("getprop sys.boot_completed"),
            ];
          } catch {
            return ["", ""];
          }
        },
        ([id, booted]) => id !== "" && id !== bootId && booted === "1",
        90000
      );
      device.run("root");
      device.run("wait-for-device");
      for (const [name, value] of props) device.shell(`setprop ${name} ${value}`);
      t.wake();
    },

    wake() {
      device.shell("svc power stayon true; input keyevent KEYCODE_WAKEUP; wm dismiss-keyguard");
      stopMaestroHelper();
    },

    maestro(flow, env = {}) {
      try {
        runMaestroFlow({
          serial,
          flowPath: path.join(flowDir, `${flow}.yaml`),
          outDir: path.join(outDir, "maestro", flow),
          env,
        });
      } finally {
        stopMaestroHelper();
      }
    },

    /** Opens the shade and taps the reminder with this title. */
    tapReminder(title, expect) {
      device.shell("cmd statusbar expand-notifications");
      t.maestro("tap-reminder", { TITLE: title.replace(/[.?+*()]/g, "."), EXPECT: expect });
    },

    screenshot(file) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      device.shell("screencap -p /data/local/tmp/screen.png");
      device.run("pull", "/data/local/tmp/screen.png", file);
    },

    /** Otherwise a scenario that passes now would keep the screenshot of an earlier failure. */
    clearEvidence: () => fs.rmSync(outDir, { recursive: true, force: true }),

    /** Best effort: the scenario error itself matters more than its evidence. */
    saveEvidence() {
      const save = (name, read) => {
        try {
          fs.mkdirSync(outDir, { recursive: true });
          fs.writeFileSync(path.join(outDir, name), read(), "utf8");
        } catch (error) {
          console.warn(`[reminders] Could not save ${name}: ${error.message}`);
        }
      };
      save("reminders.json", () =>
        JSON.stringify(
          {
            clock: device.shell("date"),
            stored: probe.stored(),
            alarms: probe.alarms(),
            posted: probe.posted(),
            state: t.readReminderState(),
          },
          null,
          2
        )
      );
      save("ui.xml", readUi);
      save("logcat.txt", () => device.shell("logcat -d -t 2000"));
      try {
        t.screenshot(path.join(outDir, "failure.png"));
      } catch (error) {
        console.warn(`[reminders] Could not save a screenshot: ${error.message}`);
      }
    },
  };
  return t;
}
