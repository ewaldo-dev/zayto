import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Database } from "sql.js";
import {
  buildPresetSeed,
  openBundledDbCopy,
  PRESERVED_META_KEYS,
  toSqlLiteral,
} from "../../../scripts/device/presetSeedSql";

const BUNDLED_DB_PATH = path.resolve(__dirname, "../../../assets/database/surayt.db");
const NOW = new Date("2026-12-29T12:00:00.000Z");

const hashBundledDb = () =>
  createHash("sha256").update(fs.readFileSync(BUNDLED_DB_PATH)).digest("hex");

const value = (db: Database, sql: string) => db.exec(sql)[0]?.values[0][0];

describe("emulator preset seeds", () => {
  let installed: Database;

  beforeEach(async () => {
    installed = await openBundledDbCopy();
    installed.run("INSERT INTO app_meta (key, value) VALUES ('backup_reconciled_v1', '1')");
    installed.run(
      "INSERT INTO app_meta (key, value) VALUES ('srs_meaning_qualified_backfilled', '1')"
    );
  });

  afterEach(() => installed.close());

  test("replaces earlier progress with exactly the preset", async () => {
    installed.run("INSERT INTO daily_activity (date_iso, xp_earned) VALUES ('2020-01-01', 9999)");
    installed.run("INSERT INTO app_meta (key, value) VALUES ('backup_restore_issue', 'x')");

    const seed = await buildPresetSeed("phase_1_done", NOW);
    installed.exec(seed.sql);

    expect(seed.totalXp).toBeGreaterThan(0);
    expect(value(installed, "SELECT sum(xp_earned) FROM daily_activity")).toBe(seed.totalXp);
    expect(
      value(
        installed,
        "SELECT count(*) FROM study_milestones WHERE key LIKE 'script_lesson_%' AND status = 'completed'"
      )
    ).toBe(6);
    expect(
      value(
        installed,
        "SELECT count(*) FROM exam_results WHERE passed = 1 AND exam_key = 'phase_script'"
      )
    ).toBe(1);
    expect(
      value(installed, "SELECT count(*) FROM app_meta WHERE key = 'backup_restore_issue'")
    ).toBe(0);

    // The same seed twice gives the same state: every user table is emptied first.
    const cards = value(installed, "SELECT count(*) FROM srs_cards");
    installed.exec(seed.sql);
    expect(value(installed, "SELECT count(*) FROM srs_cards")).toBe(cards);
  });

  test("keeps the system flags of the installed app", async () => {
    installed.run("UPDATE app_meta SET value = '999' WHERE key = 'content_version'");
    installed.exec((await buildPresetSeed("fresh_onboarded", NOW)).sql);

    expect(value(installed, "SELECT value FROM app_meta WHERE key = 'content_version'")).toBe(
      "999"
    );
    expect(value(installed, "SELECT value FROM app_meta WHERE key = 'backup_reconciled_v1'")).toBe(
      "1"
    );
    expect(PRESERVED_META_KEYS).toContain("srs_meaning_qualified_backfilled");
  });

  test("is one transaction and escapes quotes", async () => {
    const { sql } = await buildPresetSeed("welcome_back_script", NOW);
    expect(sql.startsWith("BEGIN IMMEDIATE;")).toBe(true);
    expect(sql.trimEnd().endsWith("COMMIT;")).toBe(true);
    expect(sql.match(/^(BEGIN|COMMIT)/gm)).toHaveLength(2);
    expect(toSqlLiteral("Mor Gabriel's; DROP")).toBe("'Mor Gabriel''s; DROP'");
    expect(toSqlLiteral(null)).toBe("NULL");
  });

  test("rejects unknown presets and never writes the bundled database", async () => {
    const before = hashBundledDb();
    await expect(buildPresetSeed("typo")).rejects.toThrow(/Unknown preset "typo"/);
    await buildPresetSeed("advanced_all", NOW);
    expect(hashBundledDb()).toBe(before);
  });

  test("leaves the generator out of regular Jest runs", () => {
    const base = jest.requireActual("../../../jest.config.js");
    const seedConfig = jest.requireActual("../../../scripts/device/jest.seed.config.js");
    expect(base.roots).toEqual(["<rootDir>/tests"]);
    expect(base.testMatch).not.toContain("**/*.seed.ts");
    expect(seedConfig.testMatch).toEqual(["**/*.seed.ts"]);
  });
});
