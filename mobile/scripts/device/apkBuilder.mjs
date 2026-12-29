import { execFileSync, execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pickNinja } from "./devicePolicy.mjs";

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

/** Builds an x86_64 release APK for the emulator and copies it to `apkPath`. */
export function buildEmulatorApk({ mobileRoot, sdkRoot, appEnv, apkPath }) {
  const androidRoot = path.join(mobileRoot, "android");
  const isWindows = process.platform === "win32";
  const gradlew = path.join(androidRoot, isWindows ? "gradlew.bat" : "gradlew");
  if (!fs.existsSync(gradlew)) {
    throw new Error("mobile/android is missing. Run `npx expo prebuild --platform android` first.");
  }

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
  execSync(`"${gradlew}" ${args.join(" ")} -I "${initScript}"`, {
    cwd: androidRoot,
    env,
    stdio: "inherit",
  });

  fs.mkdirSync(path.dirname(apkPath), { recursive: true });
  fs.copyFileSync(
    path.join(androidRoot, "app", "build", "outputs", "apk", "release", "app-release.apk"),
    apkPath
  );
}
