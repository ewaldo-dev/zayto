import fs from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/sql-js";
import { serializeProgressBackup } from "../../src/core/backup/progressBackupModel";
import { ProgressBackupRepository } from "../../src/core/db/repositories/ProgressBackupRepository";
import * as schema from "../../src/db/schema";
import {
  computeProfileFingerprint,
  resolveDevExperienceConfig,
} from "../../src/dev/devConfigResolver";
import { DevSeedRepository } from "../../src/dev/DevSeedRepository";
import { openBundledDbCopy } from "./presetSeedSql";

/** Fixed, so a regenerated fixture only differs when the app or the content changed. */
const NOW = new Date("2026-12-29T12:00:00.000Z");

/**
 * Generator, not a test. Writes backups with synthetic progress through the same export as the app:
 * `ZAYTO_BACKUP_DIR=<dir> ZAYTO_BACKUP_PRESETS=a,b npx jest -c scripts/device/jest.seed.config.js
 * backupFixtures`. The emulator runner starts every seed file, so it does nothing without these.
 */
test("writes backup fixtures", async () => {
  const outDir = process.env.ZAYTO_BACKUP_DIR;
  const presets = process.env.ZAYTO_BACKUP_PRESETS?.split(",");
  if (!outDir || !presets) return;

  fs.mkdirSync(outDir, { recursive: true });
  for (const preset of presets) {
    const sqlDb = await openBundledDbCopy();
    try {
      const db = drizzle(sqlDb, { schema });
      const profile = resolveDevExperienceConfig({ enabled: true, preset: preset as never }, {});
      if (!profile.enabled) throw new Error(`Unknown preset "${preset}".`);
      new DevSeedRepository(db as never).applyProfile(
        profile,
        computeProfileFingerprint(profile),
        NOW
      );
      const backup = new ProgressBackupRepository(db as never).exportProgressSnapshot(
        NOW.getTime()
      );
      const file = path.join(outDir, `${preset}.json`);
      fs.writeFileSync(file, `${serializeProgressBackup(backup)}\n`, "utf8");
    } finally {
      sqlDb.close();
    }
  }
});
