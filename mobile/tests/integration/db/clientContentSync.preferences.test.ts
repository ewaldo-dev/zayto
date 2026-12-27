import fs from "fs";
import path from "path";
import initSqlJs, { Database as SqlJsDatabase } from "sql.js";
import { SeedContentTables, upsertBundledContent } from "../../../src/db/clientContentSync";
import {
  ensureLegacyCefrColumnsRemoved,
  ensureRuntimeTables,
  ensureSchemaV2,
  RawSqliteDb,
} from "../../../src/db/clientSchemaBootstrap";
import { SeedWordRecord, SqliteParam } from "../../../src/db/seedReconciliation";
import {
  ONBOARDING_PREFS_META_KEY,
  USER_PREFERENCES_META_KEY,
} from "../../../src/core/preferences/userPreferencesModel";
import { SURAYT_DB_V29_SCHEMA_SQL } from "../../fixtures/suraytDbV29Schema";

function createRawSqliteAdapter(sqlDb: SqlJsDatabase): RawSqliteDb {
  return {
    getAllSync<T = Record<string, unknown>>(source: string, params: SqliteParam[] = []): T[] {
      const stmt = sqlDb.prepare(source);
      if (params.length > 0) stmt.bind(params);
      const rows: T[] = [];
      while (stmt.step()) rows.push(stmt.getAsObject() as T);
      stmt.free();
      return rows;
    },
    getFirstSync<T = Record<string, unknown>>(
      source: string,
      params: SqliteParam[] = []
    ): T | null {
      const stmt = sqlDb.prepare(source);
      if (params.length > 0) stmt.bind(params);
      const row = stmt.step() ? (stmt.getAsObject() as T) : null;
      stmt.free();
      return row;
    },
    runSync(source: string, params: SqliteParam[] = []) {
      sqlDb.run(source, params);
    },
    execSync(source: string) {
      sqlDb.exec(source);
    },
    withTransactionSync(task: () => void) {
      sqlDb.exec("BEGIN TRANSACTION;");
      try {
        task();
        sqlDb.exec("COMMIT;");
      } catch (err) {
        try {
          sqlDb.exec("ROLLBACK;");
        } catch {
          // Ignore rollback error while rethrowing original failure.
        }
        throw err;
      }
    },
  };
}

function buildSeed(): SeedContentTables {
  const word: SeedWordRecord = {
    id: "w_slomo",
    lesson_id: "lesson_03_slomo",
    source_section: "1.3.1",
    surayt_lat: "šlomo",
    surayt_lat_search: "slomo",
    surayt_serto: "ܫܠܳܡܐ",
    surayt_serto_unvocalized: "ܫܠܡܐ",
    root_radicals: null,
    part_of_speech: "interjection",
    gender: null,
    plural_lat: null,
    plural_serto: null,
    translation_nl: "hallo",
    translation_en: "hello",
    translation_de: "hallo",
    audio_url: "https://textbook.surayt.com/files/slomo.mp3",
    audio_alt_url: null,
    audio_verified: 1,
    audio_local: null,
    category: "begroetingen",
    priority_tier: 1,
  };
  return {
    lessons: [
      {
        id: "lesson_03_slomo",
        slug: "slomo",
        title_nl: "Hallo & bedankt",
        title_surayt_lat: "Šlomo",
        title_surayt_serto: "ܫܠܳܡܐ",
        location_theme: "Midyat",
        order_index: 1,
        course_part: 1,
        source_section: "1.3",
        description_nl: "Begroetingen",
      },
    ],
    words: [word],
    lessonWords: [
      {
        lesson_id: "lesson_03_slomo",
        word_id: "w_slomo",
        source_section: "1.3.1",
        context_translation_nl: null,
        order_index: 1,
      },
    ],
    sentences: [],
    sentenceWords: [],
    conjugations: [],
    alphabetLetters: [],
    alphabetVowels: [],
    grammarSections: [],
    cultureNotes: [],
    readingTexts: [],
    lessonExercises: [],
  };
}

function readAppMetaRows(sqlDb: SqlJsDatabase): { key: string; value: string }[] {
  const result = sqlDb.exec("SELECT key, value FROM app_meta ORDER BY key");
  const rows = result[0]?.values ?? [];
  return rows.map(([key, value]) => ({ key: String(key), value: String(value) }));
}

describe("client content sync preserves user preferences in app_meta", () => {
  test("upsertBundledContent keeps user_preferences and user_onboarding_prefs byte-identical and only bumps content_version", async () => {
    const wasmPath = path.resolve(__dirname, "../../../node_modules/sql.js/dist/sql-wasm.wasm");
    const wasmBinary = fs.readFileSync(wasmPath);
    const SQL = await initSqlJs({
      wasmBinary: wasmBinary.buffer.slice(
        wasmBinary.byteOffset,
        wasmBinary.byteOffset + wasmBinary.byteLength
      ),
    });
    const sqlDb = new SQL.Database();
    for (const statement of SURAYT_DB_V29_SCHEMA_SQL) {
      sqlDb.run(statement);
    }
    const rawDb = createRawSqliteAdapter(sqlDb);
    ensureRuntimeTables(rawDb, { enableWal: false });
    ensureSchemaV2(rawDb);
    ensureLegacyCefrColumnsRemoved(rawDb);

    // Intentionally include unusual whitespace and key order so byte-identity proves
    // the sync never parses or re-serializes existing preference rows.
    const rawUserPreferences = `{"scriptMode": "serto_only", "reviewSilentMode": true,
      "scriptAutoPlayAudio": true, "scriptSpeakingMode": "focus",
      "dictionarySortMode": "az_nl", "dictionaryFilter": "learned"}`;
    const rawOnboardingPreferences = `{ "completed": true, "learnerProfile": "heritage",
      "legalAcceptedAt": "2026-12-01T10:00:00.000Z", "legalVersion": "1.0",
      "scriptAutoPlayAudio": true, "scriptSpeakingMode": "focus",
      "scriptSpeakingEnabled": false, "legacyExtra": "keep-me" }`;

    sqlDb.run(
      `INSERT INTO app_meta (key, value) VALUES (?, ?), (?, ?), (?, ?), (?, ?)`,
      [
        USER_PREFERENCES_META_KEY,
        rawUserPreferences,
        ONBOARDING_PREFS_META_KEY,
        rawOnboardingPreferences,
        "content_version",
        "29",
        "reading_preferences",
        '{"scriptMode":"serto","viewMode":"paged","playbackRate":1}',
      ]
    );

    const beforeRows = readAppMetaRows(sqlDb);

    upsertBundledContent(rawDb, buildSeed(), 30);

    const afterRows = readAppMetaRows(sqlDb);
    const afterByKey = new Map(afterRows.map((row) => [row.key, row.value]));
    const beforeByKey = new Map(beforeRows.map((row) => [row.key, row.value]));

    expect(afterByKey.get(USER_PREFERENCES_META_KEY)).toBe(rawUserPreferences);
    expect(afterByKey.get(ONBOARDING_PREFS_META_KEY)).toBe(rawOnboardingPreferences);
    expect(afterByKey.get("content_version")).toBe("30");
    expect(afterByKey.get("reading_preferences")).toBe(beforeByKey.get("reading_preferences"));

    const unchangedBefore = beforeRows.filter((row) => row.key !== "content_version");
    const unchangedAfter = afterRows.filter((row) => row.key !== "content_version");
    expect(unchangedAfter).toEqual(unchangedBefore);

    const contentVersionRow = rawDb.getFirstSync<{ value: string }>(
      `SELECT value FROM app_meta WHERE key = 'content_version'`
    );
    expect(contentVersionRow?.value).toBe("30");

    // Minimal seed content still synchronizes as expected.
    expect(
      rawDb.getFirstSync<{ translation_nl: string }>(
        `SELECT translation_nl FROM words WHERE id = 'w_slomo'`
      )?.translation_nl
    ).toBe("hallo");
  });
});
