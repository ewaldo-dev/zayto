import { transformSync } from "@babel/core";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

interface DevicePolicyModule {
  assertDisposableEmulator: (serial: string, marker: string) => void;
  assertCheckpointComplete: (output: string) => void;
  findSerialForAvd: (
    serials: string[],
    avdName: string,
    getAvdName: (serial: string) => string
  ) => string | null;
  resolveRoutes: (
    routes: Record<string, { preset: string; flow: string; expectXpFrom?: string }[]>,
    target: string | undefined
  ) => { names: string[]; presets: string[] };
  withCleanupOnError: <T>(setup: () => Promise<T>, cleanups: (() => void)[]) => Promise<T>;
  pickScenarios: (scenarios: { name: string }[], only: string | null) => { name: string }[];
  assertOnlyAllowed: (target: string, only: string | null, scenarioRoutes: string[]) => void;
  retryLostAdbServer: <T>(runCommand: () => T, attempts?: number) => T;
  isApkSource: (relativePath: string) => boolean;
  APK_SOURCES: string[];
  describePrebuildInput: (files: [string, string][], packageJson: string) => string;
  assertFreshApk: (apkMs: number, newestSourceMs: number) => void;
  assertRoutesHaveAudio: (
    routes: Record<string, { needsAudio?: boolean }[]>,
    names: string[],
    hasAudio: boolean
  ) => void;
  pickNinja: (
    override: string | undefined,
    candidates: { path: string; version: string }[]
  ) => string;
}

function loadDevicePolicy(): DevicePolicyModule {
  const scriptPath = path.resolve(__dirname, "../../../scripts/device/devicePolicy.mjs");
  const transformed = transformSync(fs.readFileSync(scriptPath, "utf8"), {
    filename: scriptPath,
    babelrc: false,
    configFile: false,
    plugins: ["@babel/plugin-transform-modules-commonjs"],
  });
  const exports = {};
  vm.runInNewContext(transformed?.code ?? "", {
    exports,
    Error,
    Number,
    Object,
    Set,
    JSON,
    console: { warn: jest.fn() },
  });
  return exports as DevicePolicyModule;
}

const policy = loadDevicePolicy();

describe("device test safety rules", () => {
  test("refuses real phones, network devices, and emulators opened by someone else", () => {
    expect(() => policy.assertDisposableEmulator("R5CT123ABC", "1")).toThrow(/real phone/);
    expect(() => policy.assertDisposableEmulator("192.168.1.5:5555", "1")).toThrow(/real phone/);
    expect(() => policy.assertDisposableEmulator("", "1")).toThrow(/real phone/);
    expect(() => policy.assertDisposableEmulator("emulator-5554", "")).toThrow(/not started by/);
    expect(() => policy.assertDisposableEmulator("emulator-5554", "1\n")).not.toThrow();
  });

  test("reads the checkpoint result instead of trusting the exit code", () => {
    expect(() => policy.assertCheckpointComplete("0|0|0\n")).not.toThrow();
    expect(() => policy.assertCheckpointComplete("1|12|3")).toThrow(/busy/);
    expect(() => policy.assertCheckpointComplete("")).toThrow(/Unexpected/);
  });

  test("never picks a newly started emulator with another AVD name", () => {
    const names: Record<string, string> = { "emulator-5554": "my_tablet", "emulator-5556": "" };
    const getName = (serial: string) => names[serial];
    const serials = Object.keys(names);
    expect(policy.findSerialForAvd(serials, "zayto_pixel_9", getName)).toBeNull();
    names["emulator-5556"] = "zayto_pixel_9";
    expect(policy.findSerialForAvd(serials, "zayto_pixel_9", getName)).toBe("emulator-5556");
  });

  test("resolves routes to unique presets and rejects unknown names", () => {
    const routes = {
      nav: [{ preset: "mid", flow: "nav" }],
      backup: [
        { preset: "mid", flow: "export" },
        { preset: "fresh", flow: "restore", expectXpFrom: "mid" },
      ],
    };
    expect({ ...policy.resolveRoutes(routes, "all") }).toEqual({
      names: ["nav", "backup"],
      presets: ["mid", "fresh"],
    });
    expect([...policy.resolveRoutes(routes, "backup").names]).toEqual(["backup"]);
    expect(() => policy.resolveRoutes(routes, "typo")).toThrow(/Unknown route "typo"/);
    expect(() => policy.resolveRoutes(routes, undefined)).toThrow(/Unknown route/);
    expect(() => policy.resolveRoutes(routes, "toString")).toThrow(/Unknown route/);
  });

  test("picks one or all scenarios and rejects unknown names", () => {
    const scenarios = [{ name: "full-flow" }, { name: "reboot" }];
    expect(policy.pickScenarios(scenarios, null)).toEqual(scenarios);
    expect([...policy.pickScenarios(scenarios, "reboot")]).toEqual([{ name: "reboot" }]);
    expect(() => policy.pickScenarios(scenarios, "typo")).toThrow(/Choose from: full-flow, reboot/);
  });

  test("refuses an APK that is older than the code", () => {
    expect(() => policy.assertFreshApk(200, 100)).not.toThrow();
    expect(() => policy.assertFreshApk(100, 200)).toThrow(/device -- build/);
  });

  test("refuses an APK without audio only for routes that listen", () => {
    const routes = { nav: [{}], listening: [{ needsAudio: true }] };
    const check = policy.assertRoutesHaveAudio;
    expect(() => check(routes, ["nav", "listening"], false)).toThrow(/has no audio/);
    expect(() => check(routes, ["nav", "listening"], true)).not.toThrow();
    expect(() => check(routes, ["nav"], false)).not.toThrow();
    expect(() => check(routes, [], false)).not.toThrow();
  });

  test("asks for a prebuild after a change in config, plugins, or dependencies only", () => {
    const pkg = (expo: string, script = "x") =>
      JSON.stringify({ scripts: { device: script }, dependencies: { expo } });
    const describeInput = (config: string, plugin: string, packageJson: string) =>
      policy.describePrebuildInput(
        [
          ["app.json", config],
          ["plugins/a.js", plugin],
        ],
        packageJson
      );
    const base = describeInput("{}\n", "a", pkg("1"));
    expect(describeInput("{}\r\n", "a", pkg("1", "y"))).toBe(base);
    expect(describeInput('{"a":1}\n', "a", pkg("1"))).not.toBe(base);
    expect(describeInput("{}\n", "b", pkg("1"))).not.toBe(base);
    expect(describeInput("{}\n", "a", pkg("2"))).not.toBe(base);
  });

  test("allows --only for the routes with scenarios alone", () => {
    const routes = ["reminders", "streak"];
    expect(() => policy.assertOnlyAllowed("reminders", "reboot", routes)).not.toThrow();
    expect(() => policy.assertOnlyAllowed("streak", "day-1", routes)).not.toThrow();
    expect(() => policy.assertOnlyAllowed("smoke-nav", null, routes)).not.toThrow();
    expect(() => policy.assertOnlyAllowed("smoke-nav", "reboot", routes)).toThrow(/--only/);
    expect(() => policy.assertOnlyAllowed("all", "reboot", routes)).toThrow(/--only/);
  });

  test("counts native and build files as APK source, but not their build output", () => {
    expect([...policy.APK_SOURCES]).toEqual(
      expect.arrayContaining(["modules", "plugins", "package-lock.json", "metro.config.js"])
    );
    expect(policy.isApkSource("modules/zayto-time-zone/android/CMakeLists.txt")).toBe(true);
    expect(policy.isApkSource("src/features/builder/build/a.ts")).toBe(true);
    expect(policy.isApkSource("modules/zayto-time-zone/android/build/outputs/a.aar")).toBe(false);
    expect(policy.isApkSource("modules\\zayto-time-zone\\android\\.cxx\\a.o")).toBe(false);
    expect(policy.isApkSource("src/dev/devPresets.ts")).toBe(false);
    expect(policy.isApkSource("assets/database/surayt.db-shm")).toBe(false);
    expect(policy.isApkSource("assets/database/surayt.db")).toBe(true);
  });

  test("repeats an adb command only when it never reached the emulator", () => {
    const lost = () => new Error("adb.exe: cannot connect to daemon at tcp:5037");
    const recovers = jest
      .fn(() => "ok")
      .mockImplementationOnce(() => {
        throw lost();
      });
    expect(policy.retryLostAdbServer(recovers)).toBe("ok");
    expect(recovers).toHaveBeenCalledTimes(2);

    const neverRecovers = jest.fn(() => {
      throw lost();
    });
    expect(() => policy.retryLostAdbServer(neverRecovers)).toThrow(/cannot connect/);
    expect(neverRecovers).toHaveBeenCalledTimes(3);

    const realFailure = jest.fn(() => {
      throw new Error("device offline");
    });
    expect(() => policy.retryLostAdbServer(realFailure)).toThrow(/offline/);
    expect(realFailure).toHaveBeenCalledTimes(1);
  });

  test("a failed cleanup never hides the setup error", async () => {
    const setup = () => Promise.reject(new Error("adb root failed"));
    const failing = jest.fn(() => {
      throw new Error("emu kill failed");
    });
    const fallback = jest.fn();
    const unused = jest.fn();

    await expect(policy.withCleanupOnError(setup, [failing, fallback, unused])).rejects.toThrow(
      "adb root failed"
    );
    expect(failing).toHaveBeenCalledTimes(1);
    expect(fallback).toHaveBeenCalledTimes(1);
    expect(unused).not.toHaveBeenCalled();
    await expect(policy.withCleanupOnError(setup, [failing])).rejects.toThrow("adb root failed");
  });

  test("keeps the emulator when setup succeeds", async () => {
    const cleanup = jest.fn();
    await expect(policy.withCleanupOnError(async () => "ready", [cleanup])).resolves.toBe("ready");
    expect(cleanup).not.toHaveBeenCalled();
  });

  test("prefers ZAYTO_NINJA, then the newest supported SDK version", () => {
    const sdk = [
      { path: "old", version: "1.10.2" },
      { path: "ok", version: "1.12.1" },
      { path: "newest", version: "1.13.0" },
    ];
    expect(policy.pickNinja("custom", sdk)).toBe("custom");
    expect(policy.pickNinja(undefined, sdk)).toBe("newest");
    expect(() => policy.pickNinja(undefined, [sdk[0]])).toThrow(/sdkmanager "cmake;3\.31\.6"/);
  });
});
