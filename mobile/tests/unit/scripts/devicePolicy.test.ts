import { transformSync } from "@babel/core";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

interface DevicePolicyModule {
  assertDisposableEmulator: (serial: string, marker: string) => void;
  assertCheckpointComplete: (output: string) => void;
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
  vm.runInNewContext(transformed?.code ?? "", { exports, Error, Number });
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
