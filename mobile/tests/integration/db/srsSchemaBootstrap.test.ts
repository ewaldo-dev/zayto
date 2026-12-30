import fs from "fs";
import path from "path";
import initSqlJs, { Database as SqlJsDatabase } from "sql.js";
import {
  ensureAdditiveCoreColumns,
  ensureRuntimeTables,
  ensureSentenceSchema,
  RawSqliteDb,
} from "../../../src/db/clientSchemaBootstrap";
import {
  ensureSrsSchema,
  migrateSrsProgressTables,
  prepareSrsStorage,
  createStatementRunner,
} from "../../../src/db/srsSchemaBootstrap";
import { reconcileSrsRegistry } from "../../../src/core/db/repositories/srsMaintenanceQueries";
import { SURAYT_DB_V29_SCHEMA_SQL } from "../../fixtures/suraytDbV29Schema";
import { createRawSqliteAdapter } from "../../setup/rawSqliteAdapter";

const MIGRATED_FLAG = "srs_progress_tables_migrated";
let SQL: Awaited<ReturnType<typeof initSqlJs>>;
let sqlDb: SqlJsDatabase;
let db: RawSqliteDb;

beforeAll(async () => {
  SQL = await initSqlJs({ locateFile: (file) => require.resolve(`sql.js/dist/${file}`) });
});

beforeEach(() => {
  sqlDb = new SQL.Database();
  for (const statement of SURAYT_DB_V29_SCHEMA_SQL) sqlDb.run(statement);
  db = createRawSqliteAdapter(sqlDb);
  ensureRuntimeTables(db, { enableWal: false });
  ensureAdditiveCoreColumns(db);
  ensureSentenceSchema(db);
});

afterEach(() => {
  jest.restoreAllMocks();
  sqlDb.close();
});

function columnsOf(table: string): string[] {
  return db.getAllSync<{ name: string }>(`PRAGMA table_info(${table})`).map((c) => c.name);
}

function insertWord(id: string): void {
  sqlDb.run(
    `INSERT INTO words (id, surayt_lat, surayt_lat_search, surayt_serto, surayt_serto_unvocalized, part_of_speech, translation_nl, translation_en, translation_de, cefr_level, category)
     VALUES (?, 'x', 'x', 'x', 'x', 'noun', 'x', 'x', 'x', 'A1', 'alledaags')`,
    [id]
  );
}

function insertVowel(id: string, system = "surayt", latinValue = "a"): void {
  sqlDb.run(
    `INSERT INTO alphabet_vowels (id, order_index, system, name_lat, latin_value, symbol_serto)
     VALUES (?, 1, ?, 'x', ?, 'x')`,
    [id, system, latinValue]
  );
}

function insertCard(itemId: string, itemType: string, extra: Record<string, number> = {}): void {
  const row = { correct_streak: 1, lapses: 0, total_reviews: 1, last_reviewed_at: 10, ...extra };
  sqlDb.run(
    `INSERT INTO srs_cards (item_id, item_type, status, repetitions, correct_streak, lapses, total_reviews, last_reviewed_at, next_review_at)
     VALUES (?, ?, 'review', 1, ?, ?, ?, ?, 0)`,
    [itemId, itemType, row.correct_streak, row.lapses, row.total_reviews, row.last_reviewed_at]
  );
}

function insertLog(
  itemId: string,
  pillar: string,
  isCorrect: 0 | 1,
  reviewedAt: number,
  attemptType = "scheduled"
): void {
  sqlDb.run(
    `INSERT INTO srs_review_logs (item_id, skill_pillar, rating, is_correct, response_time_ms, reviewed_at, attempt_type)
     VALUES (?, ?, 3, ?, 1000, ?, ?)`,
    [itemId, pillar, isCorrect, reviewedAt, attemptType]
  );
}

function reconcile(): void {
  reconcileSrsRegistry(createStatementRunner(db));
}

function archivedIds(): string[] {
  return db
    .getAllSync<{ id: string }>(
      "SELECT item_id AS id FROM srs_cards WHERE archived_at IS NOT NULL ORDER BY item_id"
    )
    .map((row) => row.id);
}

function pillarsOf(itemId: string): string[] {
  return db
    .getAllSync<{ p: string }>(
      "SELECT skill_pillar AS p FROM srs_item_pillars WHERE item_id = ? ORDER BY p",
      [itemId]
    )
    .map((row) => row.p);
}

describe("ensureSrsSchema", () => {
  test("adds columns, tables and indexes once; a second run changes nothing", () => {
    insertCard("w_1", "word");
    ensureSrsSchema(db);
    insertLog("w_1", "vocabulary", 1, 10);

    expect(columnsOf("srs_cards")).toContain("archived_at");
    expect(columnsOf("srs_review_logs")).toEqual(
      expect.arrayContaining([
        "attempt_type",
        "item_type",
        "elapsed_days",
        "stability_before",
        "stability_after",
        "difficulty_before",
        "difficulty_after",
        "interval_days_before",
        "interval_days_after",
      ])
    );
    expect(columnsOf("srs_item_pillars")).toEqual(["item_id", "skill_pillar", "passed_at"]);
    expect(columnsOf("sentence_practice")).toEqual([
      "sentence_id",
      "correct_streak",
      "lapses",
      "last_practiced_at",
    ]);
    const master = () =>
      db.getAllSync("SELECT type, name, sql FROM sqlite_master ORDER BY type, name");
    const rows = () => [
      db.getAllSync("SELECT * FROM srs_cards"),
      db.getAllSync("SELECT * FROM srs_review_logs"),
    ];
    const before = [master(), rows()];
    ensureSrsSchema(db);
    expect([master(), rows()]).toEqual(before);
  });

  test("throws when an ALTER fails for a reason other than an existing column", () => {
    const failing = {
      ...db,
      execSync(source: string) {
        if (source.includes("ADD COLUMN archived_at")) throw new Error("disk I/O error");
        db.execSync(source);
      },
    };
    expect(() => ensureSrsSchema(failing)).toThrow("disk I/O error");
  });
});

describe("SRS registry reconciliation", () => {
  beforeEach(() => ensureSrsSchema(db));

  test("archives sentence and orphan cards, restores them when content returns, keeps logs", () => {
    insertWord("w_present");
    for (const [id, type] of [
      ["w_present", "word"],
      ["w_gone", "word"],
      ["l_gone", "letter"],
      ["s_1", "sentence"],
    ]) {
      insertCard(id, type);
      insertLog(id, "listening", 1, 10);
    }
    reconcile();
    expect(archivedIds()).toEqual(["l_gone", "s_1", "w_gone"]);
    const archivedAt = db.getFirstSync("SELECT archived_at FROM srs_cards WHERE item_id = 's_1'");

    insertWord("w_gone");
    reconcile();
    expect(archivedIds()).toEqual(["l_gone", "s_1"]);
    expect(db.getFirstSync("SELECT archived_at FROM srs_cards WHERE item_id = 's_1'")).toEqual(
      archivedAt
    );
    expect(db.getFirstSync("SELECT count(*) AS n FROM srs_review_logs")).toEqual({ n: 4 });
  });

  test("creates a new card for words without one and leaves studied cards alone", () => {
    insertWord("w_without");
    insertWord("w_studied");
    insertCard("w_studied", "word");
    reconcile();
    reconcile();
    expect(
      db.getAllSync(
        "SELECT item_id, item_type, status, repetitions FROM srs_cards ORDER BY item_id"
      )
    ).toEqual([
      { item_id: "w_studied", item_type: "word", status: "review", repetitions: 1 },
      { item_id: "w_without", item_type: "word", status: "new", repetitions: 0 },
    ]);
  });

  test("archives vowels that the review queue cannot show", () => {
    insertVowel("v_ok");
    insertVowel("v_no_latin", "surayt", "");
    insertVowel("v_classical", "classical");
    for (const id of ["v_ok", "v_no_latin", "v_classical"]) insertCard(id, "vowel");
    reconcile();
    expect(archivedIds()).toEqual(["v_classical", "v_no_latin"]);
  });
});

describe("migrateSrsProgressTables", () => {
  beforeEach(() => ensureSrsSchema(db));

  const snapshot = () => [
    db.getAllSync("SELECT * FROM srs_item_pillars ORDER BY 1, 2"),
    db.getAllSync("SELECT * FROM sentence_practice ORDER BY 1"),
    db.getAllSync("SELECT * FROM srs_review_logs ORDER BY id"),
  ];

  test("copies studied sentence cards and classifies their logs", () => {
    insertCard("s_1", "sentence", { correct_streak: 2, lapses: 1, last_reviewed_at: 77 });
    insertCard("w_1", "word");
    insertLog("s_1", "listening", 1, 77);
    insertLog("w_1", "vocabulary", 1, 10);
    migrateSrsProgressTables(db);

    expect(db.getAllSync("SELECT * FROM sentence_practice")).toEqual([
      { sentence_id: "s_1", correct_streak: 2, lapses: 1, last_practiced_at: 77 },
    ]);
    expect(
      db.getAllSync("SELECT item_id, item_type, attempt_type FROM srs_review_logs ORDER BY id")
    ).toEqual([
      { item_id: "s_1", item_type: "sentence", attempt_type: "contextual_practice" },
      { item_id: "w_1", item_type: "word", attempt_type: "scheduled" },
    ]);
    expect(pillarsOf("s_1")).toEqual([]);
  });

  test("keeps only pillars passed after the latest scheduled mistake", () => {
    insertCard("w_1", "word");
    insertLog("w_1", "listening", 1, 10);
    insertLog("w_1", "vocabulary", 0, 20);
    insertLog("w_1", "serto_reading", 1, 30);
    insertLog("w_1", "vocabulary", 0, 40, "extra_practice");
    insertLog("w_1", "vocabulary", 0, 50, "retry");
    insertLog("w_1", "grammar_roots", 1, 60, "retry");
    migrateSrsProgressTables(db);
    expect(pillarsOf("w_1")).toEqual(["serto_reading"]);
  });

  test("runs once and never overwrites newer sentence progress", () => {
    insertCard("s_1", "sentence", { correct_streak: 1 });
    migrateSrsProgressTables(db);
    sqlDb.run("UPDATE sentence_practice SET correct_streak = 5");
    const before = snapshot();
    migrateSrsProgressTables(db);
    sqlDb.run("DELETE FROM app_meta WHERE key = ?", [MIGRATED_FLAG]);
    migrateSrsProgressTables(db);
    expect(snapshot()).toEqual(before);
  });

  test("an interrupted run leaves no trace and completes on the next start", () => {
    insertCard("s_1", "sentence");
    insertCard("w_1", "word");
    insertLog("w_1", "vocabulary", 1, 10);
    const before = snapshot();
    const failing: RawSqliteDb = {
      ...db,
      runSync(source, params) {
        if (source.includes('INSERT INTO "srs_item_pillars"')) throw new Error("killed");
        return db.runSync(source, params);
      },
    };
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});

    prepareSrsStorage(failing);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(snapshot()).toEqual(before);
    expect(db.getFirstSync("SELECT 1 FROM app_meta WHERE key = ?", [MIGRATED_FLAG])).toBeNull();

    prepareSrsStorage(db);
    expect(pillarsOf("w_1")).toEqual(["vocabulary"]);
    expect(db.getFirstSync("SELECT value FROM app_meta WHERE key = ?", [MIGRATED_FLAG])).toEqual({
      value: "1",
    });
  });
});

describe("prepareSrsStorage", () => {
  test("indexes review logs before it rebuilds pillars", () => {
    const calls: string[] = [];
    prepareSrsStorage({
      ...db,
      execSync(source: string) {
        calls.push(source);
        db.execSync(source);
      },
      runSync(source, params) {
        calls.push(source);
        return db.runSync(source, params);
      },
    });
    const indexCall = calls.findIndex((c) => c.includes("idx_logs_item_id"));
    const rebuildCall = calls.findIndex((c) => c.includes('INSERT INTO "srs_item_pillars"'));
    expect(indexCall).toBeGreaterThanOrEqual(0);
    expect(rebuildCall).toBeGreaterThan(indexCall);
  });

  test("a failing registry update is reported but never blocks the app", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    sqlDb.run("DROP TABLE alphabet_vowels");
    expect(() => prepareSrsStorage(db)).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  test("the bundled database gets a card for every word and keeps its content", () => {
    const bundled = new SQL.Database(
      fs.readFileSync(path.resolve(__dirname, "../../../assets/database/surayt.db"))
    );
    try {
      const raw = createRawSqliteAdapter(bundled);
      ensureRuntimeTables(raw, { enableWal: false });
      ensureAdditiveCoreColumns(raw);
      ensureSentenceSchema(raw);
      prepareSrsStorage(raw);
      expect(
        raw.getFirstSync(
          `SELECT (SELECT count(*) FROM words) - (SELECT count(*) FROM srs_cards WHERE item_type = 'word') AS missing,
                  (SELECT count(*) FROM srs_cards WHERE archived_at IS NOT NULL) AS archived,
                  (SELECT count(*) FROM srs_cards WHERE status <> 'new') AS studied`
        )
      ).toEqual({ missing: 0, archived: 0, studied: 0 });
    } finally {
      bundled.close();
    }
  });
});
