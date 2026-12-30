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
import { ensureSrsSchema } from "../../../src/db/srsSchemaBootstrap";
import { SeedWordRecord, SqliteParam } from "../../../src/db/seedReconciliation";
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
    sentences: [
      {
        id: "s_03_1",
        lesson_id: "lesson_03_slomo",
        source_section: "1.3.1",
        surayt_lat: "Šlomo!",
        surayt_serto: "ܫܠܳܡܐ!",
        surayt_serto_unvocalized: "ܫܠܡܐ",
        translation_nl: "Hallo!",
        translation_en: "Hello!",
        translation_de: "",
        category: "dialoog",
        audio_url: "https://textbook.surayt.com/files/s1.mp3",
        audio_alt_url: null,
        audio_verified: 1,
        audio_local: null,
        word_tokens_json: '["slomo"]',
        sentence_kind: "dialogue",
        audio_bytes: 25000,
        build_chunks_json: null,
        source_order: 0,
      },
    ],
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

function snapshotUserTables(sqlDb: SqlJsDatabase) {
  const select = (table: string) =>
    sqlDb.exec(`SELECT * FROM ${table} ORDER BY 1`)[0]?.values ?? [];
  return {
    srsCards: select("srs_cards"),
    srsReviewLogs: select("srs_review_logs"),
    dailyActivity: select("daily_activity"),
    examResults: select("exam_results"),
    examSessions: select("exam_sessions"),
  };
}

describe("legacy CEFR column removal migration", () => {
  test("drops v29 CEFR columns before sync and preserves SRS, activity, and exam data", async () => {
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

    sqlDb.run(`INSERT INTO app_meta (key, value) VALUES ('content_version', '29')`);
    sqlDb.run(
      `INSERT INTO lessons (id, slug, title_nl, title_surayt_lat, title_surayt_serto, location_theme, cefr_level, order_index, course_part, source_section, description_nl)
       VALUES ('lesson_03_slomo', 'slomo', 'Hallo & bedankt', 'Šlomo', 'ܫܠܳܡܐ', 'Midyat', 'A1', 1, 1, '1.3', 'Begroetingen')`
    );
    sqlDb.run(
      `INSERT INTO words (id, lesson_id, source_section, surayt_lat, surayt_lat_search, surayt_serto, surayt_serto_unvocalized, root_radicals, part_of_speech, gender, plural_lat, plural_serto, translation_nl, translation_en, translation_de, audio_url, audio_alt_url, audio_verified, audio_local, cefr_level, category, priority_tier)
       VALUES ('w_slomo', 'lesson_03_slomo', '1.3.1', 'šlomo', 'slomo', 'ܫܠܳܡܐ', 'ܫܠܡܐ', NULL, 'interjection', NULL, NULL, NULL, 'hallo', 'hello', 'hallo', 'https://old.example/slomo.mp3', NULL, 1, NULL, 'A1', 'begroetingen', 1)`
    );
    sqlDb.run(
      `INSERT INTO lesson_words (lesson_id, word_id, source_section, context_translation_nl, order_index)
       VALUES ('lesson_03_slomo', 'w_slomo', '1.3.1', NULL, 1)`
    );
    sqlDb.run(
      `INSERT INTO sentences (id, lesson_id, source_section, surayt_lat, surayt_serto, surayt_serto_unvocalized, translation_nl, translation_en, translation_de, cefr_level, category, audio_url, audio_alt_url, audio_verified, audio_local, word_tokens_json, sentence_kind, audio_bytes, build_chunks_json, source_order)
       VALUES ('s_03_1', 'lesson_03_slomo', '1.3.1', 'Šlomo!', 'ܫܠܳܡܐ!', 'ܫܠܡܐ', 'Hallo!', 'Hello!', '', 'A1', 'dialoog', 'https://old.example/s1.mp3', NULL, 1, NULL, '["slomo"]', 'dialogue', 25000, NULL, 0)`
    );
    sqlDb.run(
      `INSERT INTO srs_cards (item_id, item_type, status, easiness_factor, stability, difficulty, interval_days, repetitions, lapses, correct_streak, total_reviews, total_correct, avg_response_ms, last_reviewed_at, next_review_at)
       VALUES ('w_slomo', 'word', 'review', 2.5, 3.2, 5.0, 12, 4, 1, 3, 7, 6, 1450, 1700000000000, 1700086400000)`
    );
    sqlDb.run(
      `INSERT INTO srs_review_logs (item_id, skill_pillar, rating, is_correct, response_time_ms, reviewed_at)
       VALUES ('w_slomo', 'vocabulary', 3, 1, 1400, 1700000000000)`
    );
    sqlDb.run(
      `INSERT INTO daily_activity (date_iso, study_seconds, reviews_completed, lessons_completed, xp_earned)
       VALUES ('2026-12-24', 1234, 12, 3, 250)`
    );
    sqlDb.run(
      `INSERT INTO exam_results (exam_key, exam_type, passed, best_score, attempts, needs_remediation, remediation_word_ids_json, passed_at)
       VALUES ('chapter_lesson_03_slomo', 'chapter', 1, 92, 2, 0, '[]', 1700000000000)`
    );
    sqlDb.run(
      `INSERT INTO exam_sessions (exam_key, exam_type, questions_json, answers_json, current_index, leave_warnings, started_at, time_limit_sec, status)
       VALUES ('chapter_lesson_03_slomo', 'chapter', '[{"id":"q1"}]', '[]', 1, 0, 1700000000000, 240, 'in_progress')`
    );

    // Added up front, so the comparison below covers every column.
    ensureSrsSchema(rawDb);
    const before = snapshotUserTables(sqlDb);

    // The migration must run before content sync ever touches the local database.
    ensureLegacyCefrColumnsRemoved(rawDb);
    for (const table of ["lessons", "words", "sentences"]) {
      const columns = rawDb.getAllSync<{ name: string }>(`PRAGMA table_info(${table})`);
      expect(columns.some((column) => column.name === "cefr_level")).toBe(false);
    }

    ensureSchemaV2(rawDb);
    upsertBundledContent(rawDb, buildSeed(), 30);

    const versionRow = rawDb.getFirstSync<{ value: string }>(
      `SELECT value FROM app_meta WHERE key = 'content_version'`
    );
    expect(versionRow?.value).toBe("30");
    expect(snapshotUserTables(sqlDb).srsCards.length).toBe(before.srsCards.length);
    expect(snapshotUserTables(sqlDb).srsCards[0].slice(0, 11)).toEqual(
      before.srsCards[0].slice(0, 11)
    );
    expect(snapshotUserTables(sqlDb).srsReviewLogs).toEqual(before.srsReviewLogs);
    expect(snapshotUserTables(sqlDb).dailyActivity).toEqual(before.dailyActivity);
    expect(snapshotUserTables(sqlDb).examResults).toEqual(before.examResults);
    expect(snapshotUserTables(sqlDb).examSessions).toEqual(before.examSessions);

    const lesson = rawDb.getFirstSync<{ order_index: number; course_part: number }>(
      `SELECT order_index, course_part FROM lessons WHERE id = 'lesson_03_slomo'`
    );
    expect(lesson).toEqual({ order_index: 1, course_part: 1 });
    expect(
      rawDb.getAllSync<{ word_id: string }>(
        `SELECT word_id FROM lesson_words WHERE lesson_id = 'lesson_03_slomo' ORDER BY word_id`
      )
    ).toEqual([{ word_id: "w_slomo" }]);
    expect(
      rawDb.getFirstSync<{ translation_nl: string }>(
        `SELECT translation_nl FROM words WHERE id = 'w_slomo'`
      )?.translation_nl
    ).toBe("hallo");

    // Running the probe again stays idempotent.
    ensureLegacyCefrColumnsRemoved(rawDb);
    expect(
      rawDb
        .getAllSync<{ name: string }>(`PRAGMA table_info(words)`)
        .some((column) => column.name === "cefr_level")
    ).toBe(false);
  });

  test("logs failed per-table drops and still migrates the remaining tables", async () => {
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
    sqlDb.run("CREATE INDEX idx_legacy_words_cefr ON words(cefr_level)");
    const rawDb = createRawSqliteAdapter(sqlDb);
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    try {
      ensureLegacyCefrColumnsRemoved(rawDb);

      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(String(warnSpy.mock.calls[0]?.[0])).toContain("words");
      for (const table of ["lessons", "sentences"]) {
        const columns = rawDb.getAllSync<{ name: string }>(`PRAGMA table_info(${table})`);
        expect(columns.some((column) => column.name === "cefr_level")).toBe(false);
      }
      {
        const columns = rawDb.getAllSync<{ name: string }>(`PRAGMA table_info(words)`);
        expect(columns.some((column) => column.name === "cefr_level")).toBe(true);
      }
    } finally {
      warnSpy.mockRestore();
    }
  });
});
