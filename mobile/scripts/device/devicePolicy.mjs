/** Pure safety rules and parsers for `device-test.mjs`. */

export const MIN_NINJA_VERSION = [1, 12];

/** Only an emulator that this script started itself may be changed, never a real phone. */
export function assertDisposableEmulator(serial, marker) {
  if (!/^emulator-\d+$/.test(serial)) {
    throw new Error(`Refusing "${serial}": only emulators may be used, never a real phone.`);
  }
  if (marker.trim() !== "1") {
    throw new Error(
      `Refusing ${serial}: it was not started by device-test. Close that emulator first.`
    );
  }
}

/** Matches on the AVD name only: another emulator may come online while ours is still booting. */
export function findSerialForAvd(serials, avdName, getAvdName) {
  return serials.find((serial) => getAvdName(serial) === avdName) ?? null;
}

/** Route names for `target` ("all" or one name) with every preset they need, without duplicates. */
export function resolveRoutes(routes, target) {
  const names = target === "all" ? Object.keys(routes) : [target];
  if (!names.every((name) => Object.hasOwn(routes, name ?? ""))) {
    throw new Error(`Unknown route "${target}". Choose from: ${Object.keys(routes).join(", ")}`);
  }
  const steps = names.flatMap((name) => routes[name]);
  const presets = steps.flatMap(({ preset, expectXpFrom }) => [preset, expectXpFrom ?? preset]);
  return { names, presets: [...new Set(presets)] };
}

/** Scenarios to run: one name after `--only`, otherwise all of them. */
export function pickScenarios(scenarios, only) {
  if (only === null) return scenarios;
  const found = scenarios.filter(({ name }) => name === only);
  if (found.length === 0) {
    const names = scenarios.map(({ name }) => name).join(", ");
    throw new Error(`Unknown scenario "${only}". Choose from: ${names}`);
  }
  return found;
}

/** Some routes have scenarios; ignoring `--only` elsewhere would hide a typo. */
export function assertOnlyAllowed(target, only, scenarioRoutes) {
  if (only !== null && !scenarioRoutes.includes(target)) {
    const allowed = scenarioRoutes.map((route) => `"run ${route}"`).join(" or ");
    throw new Error(`--only works with ${allowed}, not with "run ${target}".`);
  }
}

/** Files and folders in `mobile/` that end up in the APK or decide how it is built. */
export const APK_SOURCES = [
  "src",
  "assets",
  "modules",
  "plugins",
  "app.json",
  "package.json",
  "package-lock.json",
  "metro.config.js",
  "scripts/device/emulatorBuild.gradle",
];

/**
 * `src/dev` only exists in dev builds, build output is newer than the APK made from it, and
 * SQLite touches its `-shm` and `-wal` files whenever something reads the bundled database.
 */
export function isApkSource(relativePath) {
  const posixPath = relativePath.replaceAll("\\", "/");
  if (posixPath.startsWith("src/dev/") || /\.db-(shm|wal)$/.test(posixPath)) return false;
  return !/^modules\/[^/]+\/android\/(build|\.cxx)\//.test(posixPath);
}

/**
 * Everything that `expo prebuild` turns into native files; a change means `android/` is outdated.
 * `files` are `[name, text]` pairs. Scripts in `package.json` and line endings do not count.
 */
export function describePrebuildInput(files, packageJson) {
  const { dependencies } = JSON.parse(packageJson);
  return JSON.stringify([
    files.map(([name, text]) => [name, text.replaceAll("\r\n", "\n")]),
    dependencies,
  ]);
}

/** An APK that is older than the code would test the previous version without a warning. */
export function assertFreshApk(apkMs, newestSourceMs) {
  if (apkMs < newestSourceMs) {
    throw new Error('The APK is older than the code. Run "npm run device -- build" first.');
  }
}

/** Without clips a listening route could only fail on a button that never becomes active. */
export function assertRoutesHaveAudio(routes, names, hasAudio) {
  if (!hasAudio && names.some((name) => routes[name].some(({ needsAudio }) => needsAudio))) {
    throw new Error("This APK has no audio. Rebuild it with: npm run device -- build");
  }
}

/**
 * Repeats an adb command only when adb could not reach its own server on this computer. The
 * command never arrived at the emulator then, so repeating it cannot hide a failing test.
 */
export function retryLostAdbServer(runCommand, attempts = 3) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return runCommand();
    } catch (error) {
      if (attempt >= attempts || !/cannot connect to daemon/.test(error.message)) throw error;
      console.warn(`[adb] No connection to the adb server, attempt ${attempt} of ${attempts}.`);
    }
  }
}

/** Runs `cleanups` in order until one works when `setup` fails, and keeps the setup error. */
export async function withCleanupOnError(setup, cleanups) {
  try {
    return await setup();
  } catch (error) {
    for (const cleanup of cleanups) {
      try {
        cleanup();
        break;
      } catch {
        // Try the next cleanup: the setup error below is the one that matters.
      }
    }
    throw error;
  }
}

/** `PRAGMA wal_checkpoint` exits with 0 even when it was blocked, so its output decides. */
export function assertCheckpointComplete(output) {
  const match = /^(\d+)\|(-?\d+)\|(-?\d+)$/m.exec(output.trim());
  if (!match) throw new Error(`Unexpected wal_checkpoint output: "${output.trim()}"`);
  if (match[1] !== "0") throw new Error(`Database is busy, WAL not merged (${match[0]}).`);
}

function isSupportedNinja(version) {
  const [major = 0, minor = 0] = version.split(".").map((part) => Number.parseInt(part, 10) || 0);
  return (
    major > MIN_NINJA_VERSION[0] ||
    (major === MIN_NINJA_VERSION[0] && minor >= MIN_NINJA_VERSION[1])
  );
}

/**
 * Ninja before 1.12 fails on the long paths of React Native codegen on Windows.
 * `candidates` are the Android SDK copies as `{ path, version }`.
 */
export function pickNinja(override, candidates) {
  if (override) return override;
  const supported = candidates
    .filter((candidate) => isSupportedNinja(candidate.version))
    .sort((a, b) => b.version.localeCompare(a.version, "en", { numeric: true }));
  if (supported.length === 0) {
    throw new Error(
      'Ninja 1.12 or newer is required. Run `sdkmanager "cmake;3.31.6"` or set ZAYTO_NINJA.'
    );
  }
  return supported[0].path;
}
