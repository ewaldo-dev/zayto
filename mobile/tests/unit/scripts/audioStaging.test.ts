import { transformSync } from "@babel/core";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";

interface AudioStagingModule {
  withStagedAudio: <T>(
    options: { mobileRoot: string; audio: boolean; stage?: () => void },
    build: () => T
  ) => T;
  writeApkAudioInfo: (apkPath: string, audio: boolean) => void;
  apkHasAudio: (apkPath: string) => boolean;
}

function loadAudioStaging(): AudioStagingModule {
  const scriptPath = path.resolve(__dirname, "../../../scripts/device/audioStaging.mjs");
  const transformed = transformSync(fs.readFileSync(scriptPath, "utf8"), {
    filename: scriptPath,
    babelrc: false,
    configFile: false,
    plugins: ["@babel/plugin-transform-modules-commonjs"],
  });
  const exports = {};
  vm.runInNewContext(transformed?.code ?? "", {
    exports,
    require: (name: string) => jest.requireActual(name),
    process,
    console: { log: jest.fn() },
  });
  return exports as AudioStagingModule;
}

const staging = loadAudioStaging();
const EMPTY = { bundled: false, files: [] };
const FILLED = { bundled: true, files: ["a.mp3"] };
const OLD_TIME = new Date("2026-01-02T03:04:05Z");

describe("audio in the emulator APK", () => {
  let mobileRoot: string;
  let manifestPath: string;
  let clipPath: string;

  const readManifest = () => JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const writeManifest = (content: object) =>
    fs.writeFileSync(manifestPath, JSON.stringify(content), "utf8");
  const expectRestored = () => {
    expect(readManifest()).toEqual(EMPTY);
    expect(fs.statSync(manifestPath).mtimeMs).toBe(OLD_TIME.getTime());
  };

  beforeEach(() => {
    mobileRoot = fs.mkdtempSync(path.join(os.tmpdir(), "zayto-audio-"));
    manifestPath = path.join(mobileRoot, "src", "engine", "bundledAudioManifest.json");
    clipPath = path.join(mobileRoot, "android/app/src/main/assets/audio/a.mp3");
    for (const file of [manifestPath, clipPath]) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
    }
    fs.writeFileSync(clipPath, "clip");
    writeManifest(EMPTY);
    fs.utimesSync(manifestPath, OLD_TIME, OLD_TIME);
  });

  afterEach(() => fs.rmSync(mobileRoot, { recursive: true, force: true }));

  test("builds with the filled manifest and puts the empty one back with its old time", () => {
    const seen = staging.withStagedAudio(
      { mobileRoot, audio: true, stage: () => writeManifest(FILLED) },
      readManifest
    );
    expect(seen).toEqual(FILLED);
    expectRestored();
  });

  test.each(["\n", "\r\n"])("puts back the exact bytes with line ending %j", (lineEnding) => {
    const original = `${JSON.stringify(EMPTY, null, 2)}\n`.replaceAll("\n", lineEnding);
    fs.writeFileSync(manifestPath, original, "utf8");
    staging.withStagedAudio(
      { mobileRoot, audio: true, stage: () => writeManifest(FILLED) },
      () => undefined
    );
    expect(fs.readFileSync(manifestPath, "utf8")).toBe(original);
  });

  test.each(["staging", "build"])("restores the manifest when the %s fails", (failing) => {
    const listeners = process.listenerCount("SIGINT");
    const run = () =>
      staging.withStagedAudio(
        {
          mobileRoot,
          audio: true,
          stage: () => {
            writeManifest(FILLED);
            if (failing === "staging") throw new Error("stopped");
          },
        },
        () => {
          throw new Error("stopped");
        }
      );
    expect(run).toThrow("stopped");
    expectRestored();
    expect(process.listenerCount("SIGINT")).toBe(listeners);
  });

  test("a build without audio has no clips, even after an interrupted build", () => {
    writeManifest(FILLED);
    fs.utimesSync(manifestPath, OLD_TIME, OLD_TIME);
    const stage = jest.fn();
    const seen = staging.withStagedAudio({ mobileRoot, audio: false, stage }, readManifest);
    expect(seen).toEqual(EMPTY);
    expect(stage).not.toHaveBeenCalled();
    expect(fs.existsSync(clipPath)).toBe(false);
    expectRestored();
  });

  test("an APK counts as silent until the build says otherwise", () => {
    const apkPath = path.join(mobileRoot, "zayto.apk");
    expect(staging.apkHasAudio(apkPath)).toBe(false);
    staging.writeApkAudioInfo(apkPath, true);
    expect(staging.apkHasAudio(apkPath)).toBe(true);
    staging.writeApkAudioInfo(apkPath, false);
    expect(staging.apkHasAudio(apkPath)).toBe(false);
  });
});
