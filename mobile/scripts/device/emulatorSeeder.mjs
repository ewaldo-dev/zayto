import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { APP_ID, MARKER_PROPERTY } from "./deviceConstants.mjs";
import {
  assertCheckpointComplete,
  assertDisposableEmulator,
  retryLostAdbServer,
} from "./devicePolicy.mjs";

const DATA_DIR = `/data/data/${APP_ID}`;
const DB_PATH = `${DATA_DIR}/files/SQLite/surayt.db`;
const DEVICE_SEED_PATH = "/data/local/tmp/zayto-seed.sql";

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Runs `presetSql.seed.ts` once for all `specs` (`{ name, preset, nowMs?, practice? }`) and returns
 * per name the SQL file and the XP it results in. `timeZone` decides on which local day `nowMs` is.
 */
export function generateSeeds({ mobileRoot, seedDir, specs, timeZone }) {
  if (specs.length === 0) return new Map();
  execFileSync(
    process.execPath,
    [
      path.join(mobileRoot, "node_modules", "jest", "bin", "jest.js"),
      "--config",
      path.join(mobileRoot, "scripts", "device", "jest.seed.config.js"),
      "--silent",
    ],
    {
      cwd: mobileRoot,
      env: {
        ...process.env,
        ...(timeZone ? { TZ: timeZone } : {}),
        ZAYTO_SEED_SPECS: JSON.stringify(specs),
        ZAYTO_SEED_DIR: seedDir,
      },
      stdio: ["ignore", "ignore", "inherit"],
    }
  );
  return new Map(
    specs.map(({ name }) => {
      const file = path.join(seedDir, name);
      const { totalXp } = JSON.parse(fs.readFileSync(`${file}.json`, "utf8"));
      return [name, { sqlPath: `${file}.sql`, totalXp }];
    })
  );
}

export function createDeviceShell(adb, serial) {
  const run = (...args) =>
    retryLostAdbServer(() =>
      execFileSync(adb, ["-s", serial, ...args], {
        encoding: "utf8",
        timeout: 60000,
        maxBuffer: 20 * 1024 * 1024,
      }).trim()
    );
  return {
    run,
    shell: (command) => run("shell", command),
    query: (sql) => run("shell", `sqlite3 -bail ${DB_PATH} "${sql}"`),
  };
}

/** sqlite3 would silently create an empty database, so the app must have made its own first. */
async function ensureDatabaseReady(device) {
  const isReady = () =>
    device.shell(`[ -s ${DB_PATH} ] && echo yes || echo no`) === "yes" &&
    device.query("SELECT count(*) FROM sqlite_master WHERE name = 'app_meta'") === "1" &&
    device.query("SELECT count(*) FROM app_meta WHERE key = 'backup_reconciled_v1'") === "1";

  if (isReady()) return;
  startApp(device);
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    await sleep(1000);
    try {
      if (isReady()) return;
    } catch {
      // The app is still importing its database.
    }
  }
  throw new Error("The app did not create its database within 45 seconds.");
}

export function startApp(device) {
  device.shell(`monkey -p ${APP_ID} -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1`);
}

/**
 * Replaces the learner state of the installed app. The order matters: unmerged WAL content is
 * lost when that file is deleted, and a database that is not owned by the app makes it start
 * over silently and restore an old backup.
 */
export async function seedEmulator({ adb, serial, seed, keepBackups }) {
  const device = createDeviceShell(adb, serial);
  assertDisposableEmulator(serial, device.shell(`getprop ${MARKER_PROPERTY}`));
  await ensureDatabaseReady(device);

  device.shell(`am force-stop ${APP_ID}`);
  assertCheckpointComplete(device.query("PRAGMA wal_checkpoint(TRUNCATE)"));
  device.run("push", seed.sqlPath, DEVICE_SEED_PATH);
  device.shell(
    `sqlite3 -bail ${DB_PATH} < ${DEVICE_SEED_PATH}; status=$?; rm -f ${DEVICE_SEED_PATH}; exit $status`
  );
  assertCheckpointComplete(device.query("PRAGMA wal_checkpoint(TRUNCATE)"));

  if (!keepBackups) {
    device.shell(`rm -rf ${DATA_DIR}/files/progress_backup ${DATA_DIR}/files/backup_local`);
  }
  const owner = device.shell(`stat -c %u:%g ${DATA_DIR}`);
  device.shell(
    [
      `rm -f ${DB_PATH}-wal ${DB_PATH}-shm ${DB_PATH}-journal`,
      `chown ${owner} ${DB_PATH}`,
      `chmod 600 ${DB_PATH}`,
    ].join(" && ")
  );
  // Only restores the SELinux label, so a missing or failing command is not fatal.
  device.shell(`restorecon ${DB_PATH} 2>/dev/null || true`);
  const integrity = device.query("PRAGMA integrity_check");
  if (integrity !== "ok") throw new Error(`Database integrity check failed: ${integrity}`);
  const xp = Number(device.query("SELECT coalesce(sum(xp_earned), 0) FROM daily_activity"));
  if (xp !== seed.totalXp) throw new Error(`Seeded ${xp} XP, expected ${seed.totalXp}.`);

  const files = device.shell(`stat -c '%u:%g %n' ${DB_PATH}*`);
  if (files !== `${owner} ${DB_PATH}`) {
    throw new Error(`Expected only the app-owned database (${owner}), found: ${files}`);
  }
  console.log(`[seed] ${path.basename(seed.sqlPath, ".sql")}: ${xp} XP`);
}
