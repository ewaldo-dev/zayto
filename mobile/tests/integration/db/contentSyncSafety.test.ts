import { eq } from "drizzle-orm";
import initSqlJs from "sql.js";
import { ProgressBackupRepository } from "../../../src/core/db/repositories/ProgressBackupRepository";
import { readSeedContentTables } from "../../../src/db/clientContentSync";
import type { RawSqliteDb } from "../../../src/db/clientSchemaBootstrap";
import {
  CONTENT_SYNC_FAILED_META_KEY,
  CONTENT_SYNC_RETRY_DELAY_MS,
  forgetContentSyncFailure,
  isContentSyncBackedOff,
  rememberContentSyncFailure,
} from "../../../src/db/contentSyncBackoff";
import { appMeta } from "../../../src/db/schema";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { createRawSqliteAdapter } from "../../setup/rawSqliteAdapter";

const mockConfig = { version: "1.0.0" };
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return mockConfig;
    },
  },
}));

async function openRaw(schemaSql: string) {
  const SQL = await initSqlJs({
    locateFile: (file: string) => require.resolve(`sql.js/dist/${file}`),
  });
  const sqlDb = new SQL.Database();
  sqlDb.exec(schemaSql);
  return { sqlDb, raw: createRawSqliteAdapter(sqlDb) };
}

const CONTENT_SQL = `
  CREATE TABLE lessons (id TEXT); INSERT INTO lessons VALUES ('l1');
  CREATE TABLE words (id TEXT); INSERT INTO words VALUES ('w1');
`;

describe("readSeedContentTables", () => {
  test("treats only a table that the asset does not have as empty", async () => {
    const { raw } = await openRaw(CONTENT_SQL);
    const seed = readSeedContentTables(raw);
    expect(seed.lessons).toHaveLength(1);
    expect(seed.cultureNotes).toEqual([]);
  });

  test("passes on a read error instead of returning an empty table", async () => {
    const { raw } = await openRaw(CONTENT_SQL);
    const read = raw.getAllSync.bind(raw);
    raw.getAllSync = ((source: string) => {
      if (source.includes("FROM words")) throw new Error("disk I/O error");
      return read(source);
    }) as RawSqliteDb["getAllSync"];
    expect(() => readSeedContentTables(raw)).toThrow("disk I/O error");
  });

  test.each(["lessons", "words"])("refuses an asset with an empty %s table", async (table) => {
    const { raw } = await openRaw(`${CONTENT_SQL} DELETE FROM ${table};`);
    expect(() => readSeedContentTables(raw)).toThrow("no lessons or words");
  });
});

describe("content sync backoff", () => {
  const META_SQL = "CREATE TABLE app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);";
  const NOW = 1_800_000_000_000;

  test("waits a day for the same version only, until it is forgotten", async () => {
    const { raw } = await openRaw(META_SQL);
    expect(isContentSyncBackedOff(raw, 36, NOW)).toBe(false);
    rememberContentSyncFailure(raw, 36, NOW);
    expect(isContentSyncBackedOff(raw, 36, NOW + CONTENT_SYNC_RETRY_DELAY_MS - 1)).toBe(true);
    expect(isContentSyncBackedOff(raw, 36, NOW + CONTENT_SYNC_RETRY_DELAY_MS)).toBe(false);
    expect(isContentSyncBackedOff(raw, 37, NOW)).toBe(false);
    expect(isContentSyncBackedOff(raw, 36, NOW - 1)).toBe(false);
    forgetContentSyncFailure(raw);
    expect(isContentSyncBackedOff(raw, 36, NOW)).toBe(false);
  });

  test("retries at once after an app update", async () => {
    const { raw } = await openRaw(META_SQL);
    rememberContentSyncFailure(raw, 36, NOW);
    expect(isContentSyncBackedOff(raw, 36, NOW)).toBe(true);
    mockConfig.version = "1.0.1";
    expect(isContentSyncBackedOff(raw, 36, NOW)).toBe(false);
    mockConfig.version = "1.0.0";
  });

  test("stays out of the backup and out of a restore", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    try {
      const repo = new ProgressBackupRepository(db);
      const row = { key: CONTENT_SYNC_FAILED_META_KEY, value: '{"version":36,"atMs":1}' };
      db.insert(appMeta).values(row).run();
      const snapshot = repo.exportProgressSnapshot(1);
      expect(snapshot.appMeta.map((entry) => entry.key)).not.toContain(row.key);

      db.delete(appMeta).where(eq(appMeta.key, row.key)).run();
      repo.restoreProgressSnapshot({ ...snapshot, appMeta: [...snapshot.appMeta, row] });
      expect(db.select().from(appMeta).where(eq(appMeta.key, row.key)).get()).toBeUndefined();
    } finally {
      sqlDb.close();
    }
  });
});
