import { execFileSync } from "node:child_process";

const TARGET_PACKAGES = [
  { id: "host.exp.exponent", label: "Expo Go" },
  { id: "com.zayto.app", label: "Zayto Development Build" },
];

const PERMISSION = "android.permission.RECORD_AUDIO";

function runAdb(args) {
  return execFileSync("adb", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function getConnectedDevices() {
  const output = runAdb(["devices"]);
  return output
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(/\s+/))
    .filter((parts) => parts.length >= 2 && parts[1] === "device")
    .map((parts) => parts[0]);
}

function main() {
  let devices;
  try {
    devices = getConnectedDevices();
  } catch (err) {
    console.error("Failed to run adb. Ensure Android Platform-Tools (adb) is on PATH.");
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }

  if (devices.length === 0) {
    console.error("No connected Android device or emulator found via adb.");
    process.exit(1);
  }

  for (const serial of devices) {
    console.info(`Device: ${serial}`);
    for (const pkg of TARGET_PACKAGES) {
      try {
        runAdb(["-s", serial, "shell", "pm", "revoke", pkg.id, PERMISSION]);
        console.info(`  [OK] Revoked ${PERMISSION} for ${pkg.label} (${pkg.id})`);
      } catch (err) {
        const stderr =
          err && typeof err === "object" && "stderr" in err ? String(err.stderr).trim() : "";
        if (stderr.includes("Unknown package") || stderr.includes("not found")) {
          console.info(`  [SKIP] ${pkg.label} (${pkg.id}) is not installed on this device`);
        } else {
          console.warn(
            `  [WARN] Could not revoke ${PERMISSION} for ${pkg.label} (${pkg.id}): ${stderr || String(err)}`
          );
        }
      }
    }
  }
}

main();
