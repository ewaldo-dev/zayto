import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Database } from "sql.js";
import {
  buildPresetSeed,
  openBundledDbCopy,
  type SeedPractice,
  toSqlLiteral,
} from "../../../scripts/device/presetSeedSql";
import { getTableName, is } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sql-js";
import { SQLiteTable } from "drizzle-orm/sqlite-core";
import { ReminderRepository } from "../../../src/core/db/repositories/ReminderRepository";
import * as schema from "../../../src/db/schema";
import { USER_PROGRESS_TABLES } from "../../../src/dev/DevSeedRepository";

const BUNDLED_DB_PATH = path.resolve(__dirname, "../../../assets/database/surayt.db");
const NOW = new Date("2026-12-29T12:00:00.000Z");

const hashBundledDb = () =>
  createHash("sha256").update(fs.readFileSync(BUNDLED_DB_PATH)).digest("hex");

const value = (db: Database, sql: string) => db.exec(sql)[0]?.values[0][0];

/** Bundled learning content; `app_meta` is cleared per key instead of as a whole. */
const NON_PROGRESS_TABLES = [
  "app_meta",
  "lessons",
  "words",
  "lesson_words",
  "verb_conjugations",
  "sentences",
  "sentence_words",
  "alphabet_letters",
  "alphabet_vowels",
  "grammar_sections",
  "culture_notes",
  "reading_texts",
  "lesson_exercises",
];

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
    installed.run("INSERT INTO app_meta (key, value) VALUES ('future_migration_v9', '1')");
    installed.exec((await buildPresetSeed("fresh_onboarded", NOW)).sql);

    expect(value(installed, "SELECT value FROM app_meta WHERE key = 'content_version'")).toBe(
      "999"
    );
    expect(value(installed, "SELECT value FROM app_meta WHERE key = 'backup_reconciled_v1'")).toBe(
      "1"
    );
    expect(
      value(
        installed,
        "SELECT count(*) FROM app_meta WHERE key IN ('future_migration_v9', 'srs_meaning_qualified_backfilled')"
      )
    ).toBe(2);
  });

  test("clears learner preferences and bookmarks of the installed app", async () => {
    installed.run(
      "INSERT INTO app_meta (key, value) VALUES ('reading_bookmark:1', 'x'), ('feedback_shake_enabled', '0')"
    );
    installed.exec((await buildPresetSeed("fresh_onboarded", NOW)).sql);
    expect(
      value(
        installed,
        "SELECT count(*) FROM app_meta WHERE key IN ('reading_bookmark:1', 'feedback_shake_enabled')"
      )
    ).toBe(0);
  });

  test("classifies every schema table as content or learner progress", () => {
    const tables = Object.values(schema)
      .filter((entry) => is(entry, SQLiteTable))
      .map((table) => getTableName(table as SQLiteTable));
    const progress = USER_PROGRESS_TABLES.map((table) => getTableName(table));
    expect(tables.sort()).toEqual([...NON_PROGRESS_TABLES, ...progress].sort());
  });

  test("is one transaction and escapes quotes", async () => {
    const { sql } = await buildPresetSeed("welcome_back_script", NOW);
    expect(sql.startsWith("BEGIN IMMEDIATE;")).toBe(true);
    expect(sql.trimEnd().endsWith("COMMIT;")).toBe(true);
    expect(sql.match(/^(BEGIN|COMMIT)/gm)).toHaveLength(2);
    expect(toSqlLiteral("Mor Gabriel's; DROP")).toBe("'Mor Gabriel''s; DROP'");
    expect(toSqlLiteral(null)).toBe("NULL");
  });

  test("stores the reminder choice and the offer history at the given moment", async () => {
    const stateSql = "SELECT value FROM app_meta WHERE key = 'practice_reminder_state'";
    installed.exec((await buildPresetSeed("reminder_script", NOW)).sql);
    expect(JSON.parse(String(value(installed, stateSql)))).toEqual({
      preset: "evening",
      offerCount: 0,
      lastOfferedAtMs: null,
      isOfferClosed: true,
    });
    installed.exec((await buildPresetSeed("reminder_second_offer", NOW)).sql);
    expect(JSON.parse(String(value(installed, stateSql)))).toEqual({
      preset: "off",
      offerCount: 1,
      lastOfferedAtMs: NOW.getTime() - 8 * 24 * 60 * 60 * 1000,
      isOfferClosed: false,
    });
    installed.exec((await buildPresetSeed("beginner", NOW)).sql);
    expect(value(installed, stateSql)).toBeUndefined();
  });

  test.each(["exam_dialogue", "repeated_story", "spoken_word"] as const)(
    "a %s counts as practice only on its own day",
    async (kind) => {
      const today = new Date(NOW.getTime() + 24 * 60 * 60 * 1000);
      const hasPracticed = async (practice: SeedPractice | null) => {
        installed.exec((await buildPresetSeed("reminder_script", NOW, practice)).sql);
        return new ReminderRepository(drizzle(installed, { schema }) as never).hasPracticedOn(
          today
        );
      };
      expect(await hasPracticed(null)).toBe(false);
      expect(await hasPracticed({ kind, atMs: today.getTime() })).toBe(true);
    }
  );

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
