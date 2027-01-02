import fs from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/sql-js";
import initSqlJs, { type Database as SqlJsDatabase } from "sql.js";
import { openBundledDbCopy } from "../../../scripts/device/presetSeedSql";
import { inspectProgressBackup } from "../../../src/core/backup/progressBackupModel";
import { ProgressBackupRepository } from "../../../src/core/db/repositories/ProgressBackupRepository";
import { BUNDLED_CONTENT_VERSION } from "../../../src/db/client";
import { readSeedContentTables, upsertBundledContent } from "../../../src/db/clientContentSync";
import {
  ensureLegacyCefrColumnsRemoved,
  ensureRuntimeTables,
  ensureSchemaV2,
} from "../../../src/db/clientSchemaBootstrap";
import * as schema from "../../../src/db/schema";
import { SURAYT_DB_V29_SCHEMA_SQL } from "../../fixtures/suraytDbV29Schema";
import { createRawSqliteAdapter } from "../../setup/rawSqliteAdapter";

const COUNTS_SQL = `
  SELECT (SELECT count(*) FROM paradigms) AS paradigms,
         (SELECT count(*) FROM paradigm_forms) AS forms,
         (SELECT count(*) FROM paradigm_forms f JOIN words w ON w.id = f.word_id) AS links,
         (SELECT value FROM app_meta WHERE key = 'content_version') AS version`;
const EXPECTED = {
  paradigms: 323,
  forms: 2257,
  links: 251,
  version: String(BUNDLED_CONTENT_VERSION),
};

describe("updating an existing installation to the paradigms", () => {
  let bundled: SqlJsDatabase;
  beforeAll(async () => {
    bundled = await openBundledDbCopy();
  });
  afterAll(() => bundled.close());

  /** An update to the real bundled database, in the order of `syncBundledContentIfNeeded()`. */
  function update(local: SqlJsDatabase): void {
    const raw = createRawSqliteAdapter(local);
    ensureLegacyCefrColumnsRemoved(raw);
    ensureSchemaV2(raw);
    const seed = readSeedContentTables(createRawSqliteAdapter(bundled));
    upsertBundledContent(raw, seed, BUNDLED_CONTENT_VERSION);
    ensureRuntimeTables(raw, { enableWal: false });
  }

  test("from version 34, with the progress of a learner unchanged", async () => {
    const local = await openBundledDbCopy();
    try {
      const backup = path.resolve(__dirname, "../../fixtures/backups/content34/part_2_done.json");
      const inspection = inspectProgressBackup(fs.readFileSync(backup, "utf8"));
      if (inspection.status !== "ok") throw new Error(`Unreadable: ${inspection.status}`);
      const repository = new ProgressBackupRepository(drizzle(local, { schema }) as never);
      repository.restoreProgressSnapshot(inspection.payload, "import");
      const before = repository.exportProgressSnapshot(0);
      expect(before.srsCards.length).toBeGreaterThan(0);

      // Back to version 34 only now: the restore above runs today's code, which needs the tables
      local.exec(`
        DROP TABLE IF EXISTS paradigm_form_progress;
        DROP TABLE IF EXISTS paradigm_forms; DROP TABLE IF EXISTS paradigms;
        UPDATE app_meta SET value = '34' WHERE key = 'content_version';`);

      update(local);

      expect(createRawSqliteAdapter(local).getFirstSync(COUNTS_SQL)).toEqual(EXPECTED);
      const after = repository.exportProgressSnapshot(0);
      expect(after.srsCards).toEqual(before.srsCards);
      expect(after.examResults).toEqual(before.examResults);
      expect(after.dailyActivity).toEqual(before.dailyActivity);
    } finally {
      local.close();
    }
  });

  test("from the schema of version 29", async () => {
    const SQL = await initSqlJs({
      locateFile: (file: string) => require.resolve(`sql.js/dist/${file}`),
    });
    const local = new SQL.Database();
    try {
      for (const statement of SURAYT_DB_V29_SCHEMA_SQL) local.run(statement);
      local.run("INSERT INTO app_meta (key, value) VALUES ('content_version', '29')");
      local.run(
        "INSERT INTO daily_activity (date_iso, xp_earned, reviews_completed) VALUES ('2026-06-01', 40, 8)"
      );
      update(local);
      const raw = createRawSqliteAdapter(local);
      expect(raw.getFirstSync(COUNTS_SQL)).toEqual(EXPECTED);
      expect(raw.getAllSync("SELECT date_iso, xp_earned FROM daily_activity")).toEqual([
        { date_iso: "2026-06-01", xp_earned: 40 },
      ]);
    } finally {
      local.close();
    }
  });
});
