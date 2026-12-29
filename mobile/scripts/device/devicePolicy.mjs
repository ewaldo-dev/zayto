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
