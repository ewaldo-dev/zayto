import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildEmulatorApk } from "./device/apkBuilder.mjs";
import {
  assertDisposableEmulator,
  resolveRoutes,
  withCleanupOnError,
} from "./device/devicePolicy.mjs";
import {
  APP_ID,
  createDeviceShell,
  generateSeeds,
  MARKER_PROPERTY,
  seedEmulator,
  startApp,
} from "./device/emulatorSeeder.mjs";
import {
  ANDROID_DEVICE_MAP,
  bootOrReuseAvd,
  findRunningSerialForAvd,
  resolveAndroidSdk,
  runMaestroFlow,
} from "./verify/android-driver.mjs";

const mobileRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const verifyRoot = path.resolve(mobileRoot, "..", ".verify");
const seedDir = path.join(verifyRoot, "seeds");
const flowDir = path.join(mobileRoot, "scripts", "verify", "maestro");
const AVD_NAME = ANDROID_DEVICE_MAP.phone;
const APK_PROPERTY = "debug.zayto.apk";

/**
 * Each step seeds a preset and then runs a flow. The flow checks `XP`: the total of that preset, or
 * of `expectXpFrom` when the flow brings back progress from another preset.
 */
const ROUTES = {
  "smoke-nav": [{ preset: "mid_phase_1", flow: "smoke-nav" }],
  "save-offer": [{ preset: "welcome_back_script", flow: "save-offer" }],
  "backup-roundtrip": [
    { preset: "mid_phase_1", flow: "backup-export" },
    { preset: "fresh_onboarded", flow: "backup-restore", expectXpFrom: "mid_phase_1" },
  ],
};

const HELP = `Zayto emulator tests (disposable emulator only, never a real phone)

Usage: npm run device -- <command> [options]

  build [--variant production|preview]   Build the emulator APK into .verify/apk/
  seed <preset> [--keep-backups]         Put a dev preset into the app and open it
  run <route|all>                        Seed and run a Maestro route
  stop                                   Stop the emulator started by this script

Options:
  --window       Show the emulator window (default: headless)
  --keep-alive   Keep the emulator running after "run"
  --variant      APK variant for every command (default: production)

Routes: ${Object.keys(ROUTES).join(", ")}
Presets: see DEV_PRESETS in mobile/src/dev/devPresets.ts`;

function parseArgs(argv) {
  const options = { window: false, keepAlive: false, keepBackups: false, variant: "production" };
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--window") options.window = true;
    else if (arg === "--keep-alive") options.keepAlive = true;
    else if (arg === "--keep-backups") options.keepBackups = true;
    else if (arg === "--variant") options.variant = argv[++i];
    else if (arg.startsWith("--")) throw new Error(`Unknown option: ${arg}`);
    else positional.push(arg);
  }
  if (options.variant !== "production" && options.variant !== "preview") {
    throw new Error(`Unknown variant "${options.variant}".`);
  }
  return { command: positional[0], target: positional[1], options };
}

const apkPathFor = (variant) => path.join(verifyRoot, "apk", `zayto-${variant}.apk`);

async function hashFile(file) {
  const hash = createHash("sha256");
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest("hex").slice(0, 32);
}

async function installApk(device, apkPath) {
  const hash = await hashFile(apkPath);
  if (device.shell(`getprop ${APK_PROPERTY}`) === hash) return;
  // The emulator is disposable, so an app with another signature or older data can go.
  if (device.shell(`pm list packages ${APP_ID}`).includes(`package:${APP_ID}`)) {
    device.run("uninstall", APP_ID);
  }
  device.run("install", apkPath);
  device.shell(`setprop ${APK_PROPERTY} ${hash}`);
}

/** Boots a read-only emulator and marks it; an emulator opened by someone else is refused. */
async function openDisposableEmulator(sdk, options) {
  const apkPath = apkPathFor(options.variant);
  if (!fs.existsSync(apkPath)) {
    throw new Error(
      `${apkPath} is missing. Run "npm run device -- build --variant ${options.variant}" first.`
    );
  }

  const { serial, startedByUs, child } = await bootOrReuseAvd(sdk, AVD_NAME, {
    headless: !options.window,
    extraArgs: ["-read-only", "-no-snapshot-save"],
  });
  const device = createDeviceShell(sdk.adb, serial);
  if (!startedByUs) {
    assertDisposableEmulator(serial, device.shell(`getprop ${MARKER_PROPERTY}`));
    await installApk(device, apkPath);
    return { serial, device, startedNow: false };
  }

  child.unref();
  const setup = async () => {
    device.run("root");
    device.run("wait-for-device");
    device.shell(`setprop ${MARKER_PROPERTY} 1`);
    for (const scale of ["window_animation", "transition_animation", "animator_duration"]) {
      device.shell(`settings put global ${scale}_scale 0`);
    }
    await installApk(device, apkPath);
    return { serial, device, startedNow: true };
  };
  return withCleanupOnError(setup, [() => device.run("emu", "kill"), () => child.kill()]);
}

/** Also rescans, because the save dialog otherwise keeps listing the deleted files. */
function clearExportedFiles(device) {
  device.shell("rm -f /sdcard/Download/zayto-voortgang*");
  device.shell("content call --uri content://media --method scan_volume --arg external_primary");
}

async function runRoute(sdk, emulator, name, seeds) {
  const startedAt = Date.now();
  clearExportedFiles(emulator.device);
  for (const step of ROUTES[name]) {
    const seed = seeds.get(step.preset);
    await seedEmulator({ adb: sdk.adb, serial: emulator.serial, seed, keepBackups: false });
    runMaestroFlow({
      serial: emulator.serial,
      flowPath: path.join(flowDir, `${step.flow}.yaml`),
      outDir: path.join(verifyRoot, "maestro", step.flow),
      env: { XP: seeds.get(step.expectXpFrom ?? step.preset).totalXp },
    });
  }
  console.log(`[run] ${name}: passed in ${Math.round((Date.now() - startedAt) / 1000)}s`);
}

async function main() {
  const { command, target, options } = parseArgs(process.argv.slice(2));
  if (!command || command === "help") {
    console.log(HELP);
    return;
  }
  const sdk = resolveAndroidSdk();
  if (!sdk) throw new Error("Android SDK not found (set ANDROID_HOME).");

  if (command === "build") {
    const apkPath = apkPathFor(options.variant);
    buildEmulatorApk({ mobileRoot, sdkRoot: sdk.sdkRoot, appEnv: options.variant, apkPath });
    console.log(`[build] ${apkPath}`);
  } else if (command === "seed") {
    if (!target) throw new Error("Which preset? Example: npm run device -- seed mid_phase_1");
    const seed = generateSeeds({ mobileRoot, seedDir, presets: [target] }).get(target);
    const { serial, device } = await openDisposableEmulator(sdk, options);
    await seedEmulator({ adb: sdk.adb, serial, seed, keepBackups: options.keepBackups });
    startApp(device);
    console.log(`[seed] ${serial} stays open. Close it with: npm run device -- stop`);
  } else if (command === "run") {
    const { names, presets } = resolveRoutes(ROUTES, target);
    const seeds = generateSeeds({ mobileRoot, seedDir, presets });
    const emulator = await openDisposableEmulator(sdk, options);
    try {
      for (const name of names) await runRoute(sdk, emulator, name, seeds);
    } finally {
      if (emulator.startedNow && !options.keepAlive) emulator.device.run("emu", "kill");
    }
  } else if (command === "stop") {
    const serial = findRunningSerialForAvd(sdk.adb, AVD_NAME);
    if (!serial) return;
    const device = createDeviceShell(sdk.adb, serial);
    assertDisposableEmulator(serial, device.shell(`getprop ${MARKER_PROPERTY}`));
    device.run("emu", "kill");
  } else {
    throw new Error(`Unknown command "${command}".\n\n${HELP}`);
  }
}

main().catch((error) => {
  console.error(`[device-test] ${error instanceof Error ? error.message : error}`);
  process.exit(1);
});
