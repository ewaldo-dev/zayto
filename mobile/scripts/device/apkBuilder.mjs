import { execFileSync, execSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { withStagedAudio, writeApkAudioInfo } from "./audioStaging.mjs";
import { describePrebuildInput, pickNinja } from "./devicePolicy.mjs";

function findSdkNinjas(sdkRoot) {
  const cmakeRoot = path.join(sdkRoot, "cmake");
  if (!fs.existsSync(cmakeRoot)) return [];
  return fs
    .readdirSync(cmakeRoot)
    .map((dir) => path.join(cmakeRoot, dir, "bin", "ninja.exe"))
    .filter((file) => fs.existsSync(file))
    .map((file) => ({
      path: file,
      version: execFileSync(file, ["--version"], { encoding: "utf8" }).trim(),
    }));
}

/** Recreates `android/` when its input changed: Gradle alone would keep the old manifest. */
function ensurePrebuild(mobileRoot, gradlew) {
  const read = (name) => fs.readFileSync(path.join(mobileRoot, name), "utf8");
  const plugins = fs.readdirSync(path.join(mobileRoot, "plugins")).sort();
  const files = ["app.json", ...plugins.map((name) => `plugins/${name}`)].map((name) => [
    name,
    read(name),
  ]);
  const hash = createHash("sha256")
    .update(describePrebuildInput(files, read("package.json")))
    .digest("hex");
  const stampPath = path.join(mobileRoot, "android", ".zayto-prebuild");
  const isCurrent =
    fs.existsSync(gradlew) &&
    fs.existsSync(stampPath) &&
    fs.readFileSync(stampPath, "utf8") === hash;
  if (isCurrent) return;

  console.log("[build] Native configuration changed, running expo prebuild.");
  execSync("npx expo prebuild --platform android --clean --no-install", {
    cwd: mobileRoot,
    env: { ...process.env, CI: "1", EXPO_NO_GIT_STATUS: "1" },
    stdio: "inherit",
  });
  fs.writeFileSync(stampPath, hash, "utf8");
}

/** Builds an x86_64 release APK for the emulator and copies it to `apkPath`. */
export function buildEmulatorApk({ mobileRoot, sdkRoot, appEnv, audio, apkPath }) {
  const androidRoot = path.join(mobileRoot, "android");
  const isWindows = process.platform === "win32";
  const gradlew = path.join(androidRoot, isWindows ? "gradlew.bat" : "gradlew");
  ensurePrebuild(mobileRoot, gradlew);

  const env = {
    ...process.env,
    ANDROID_HOME: sdkRoot,
    CI: "1",
    EXPO_PUBLIC_APP_ENV: appEnv,
    SENTRY_DISABLE_AUTO_UPLOAD: "true",
  };
  if (isWindows) {
    env.ZAYTO_NINJA = pickNinja(process.env.ZAYTO_NINJA, findSdkNinjas(sdkRoot));
    console.log(`[build] Ninja: ${env.ZAYTO_NINJA}`);
  }

  const initScript = path.join(mobileRoot, "scripts", "device", "emulatorBuild.gradle");
  const args = ["assembleRelease", "-PreactNativeArchitectures=x86_64", "--console=plain"];
  const startedAt = new Date();
  withStagedAudio({ mobileRoot, audio }, () =>
    execSync(`"${gradlew}" ${args.join(" ")} -I "${initScript}"`, {
      cwd: androidRoot,
      env,
      stdio: "inherit",
    })
  );

  fs.mkdirSync(path.dirname(apkPath), { recursive: true });
  fs.copyFileSync(
    path.join(androidRoot, "app", "build", "outputs", "apk", "release", "app-release.apk"),
    apkPath
  );
  // The copy keeps the old time when Gradle had nothing to do, and `run` would refuse it.
  fs.utimesSync(apkPath, startedAt, startedAt);
  writeApkAudioInfo(apkPath, audio);
}
