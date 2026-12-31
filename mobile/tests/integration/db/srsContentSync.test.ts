import fs from "fs";
import path from "path";
import initSqlJs, { Database as SqlJsDatabase } from "sql.js";
import { drizzle } from "drizzle-orm/sql-js";
import { WordRepository } from "../../../src/core/db/repositories/WordRepository";
import {
  readSeedContentTables,
  SeedContentTables,
  upsertBundledContent,
} from "../../../src/db/clientContentSync";
import * as schema from "../../../src/db/schema";
import { ensureSchemaV2 } from "../../../src/db/clientSchemaBootstrap";
import { ensureSrsSchema } from "../../../src/db/srsSchemaBootstrap";
import {
  filterPreparedEntries,
  prepareDictionaryEntries,
} from "../../../src/features/dictionary/dictionaryModel";
import type { SeedWordRecord } from "../../../src/db/seedReconciliation";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { createRawSqliteAdapter } from "../../setup/rawSqliteAdapter";

const LEGACY_LESSON = "lesson_midyat_01";
let sqlDb: SqlJsDatabase;

beforeEach(async () => {
  ({ sqlDb } = await createTestDrizzleDb());
  sqlDb.exec("CREATE UNIQUE INDEX idx_conj_unique ON verb_conjugations(word_id, tense, person)");
});

function seedWord(id: string, latSearch = id): SeedWordRecord {
  return {
    id,
    lesson_id: null,
    surayt_lat: latSearch,
    surayt_lat_search: latSearch,
    surayt_serto: `serto_${latSearch}`,
    surayt_serto_unvocalized: `serto_${latSearch}`,
    part_of_speech: "noun",
    translation_nl: "x",
    translation_en: "x",
    translation_de: "x",
    category: "alledaags",
  };
}

function seedSentence(id: string) {
  return {
    id,
    lesson_id: null,
    surayt_lat: "x",
    surayt_serto: "x",
    surayt_serto_unvocalized: "x",
    translation_nl: "x",
    translation_en: "x",
    translation_de: "x",
    category: "dialoog",
    audio_url: null,
    audio_local: null,
    word_tokens_json: "[]",
  };
}

function makeSeed(overrides: Partial<SeedContentTables> = {}): SeedContentTables {
  return {
    lessons: [],
    words: [seedWord("w_kept")],
    lessonWords: [],
    sentences: [seedSentence("s_kept")],
    sentenceWords: [],
    conjugations: [],
    alphabetLetters: [],
    alphabetVowels: [],
    grammarSections: [],
    cultureNotes: [],
    readingTexts: [],
    lessonExercises: [],
    ...overrides,
  };
}

const sync = (seed: SeedContentTables) =>
  upsertBundledContent(createRawSqliteAdapter(sqlDb), seed, 99);
const all = (source: string) => createRawSqliteAdapter(sqlDb).getAllSync(source);
const archived = () =>
  all("SELECT item_id FROM srs_cards WHERE archived_at IS NOT NULL ORDER BY 1").map(
    (row) => row.item_id
  );

function insertWord(id: string, latSearch = id, lessonId: string | null = null): void {
  sqlDb.run(
    `INSERT INTO words (id, lesson_id, surayt_lat, surayt_lat_search, surayt_serto, surayt_serto_unvocalized, part_of_speech, translation_nl, translation_en, translation_de)
     VALUES (?, ?, ?, ?, ?, ?, 'noun', 'x', 'x', 'x')`,
    [id, lessonId, latSearch, latSearch, `serto_${latSearch}`, `serto_${latSearch}`]
  );
}

interface CardFixture {
  type?: string;
  stability?: number;
  difficulty?: number;
  interval?: number;
  lapses?: number;
  lastReviewedAt?: number;
}

function insertStudiedCard(id: string, card: CardFixture = {}): void {
  sqlDb.run(
    `INSERT INTO srs_cards (item_id, item_type, status, stability, difficulty, interval_days, repetitions, lapses, total_reviews, total_correct, last_reviewed_at, next_review_at)
     VALUES (?, ?, 'review', ?, ?, ?, 2, ?, 3, 2, ?, ?)`,
    [
      id,
      card.type ?? "word",
      card.stability ?? 4,
      card.difficulty ?? 5,
      card.interval ?? 4,
      card.lapses ?? 0,
      card.lastReviewedAt ?? 10,
      (card.lastReviewedAt ?? 10) + 1000,
    ]
  );
  sqlDb.run(
    `INSERT INTO srs_review_logs (item_id, skill_pillar, rating, is_correct, response_time_ms, reviewed_at)
     VALUES (?, 'listening', 3, 1, 1000, ?)`,
    [id, card.lastReviewedAt ?? 10]
  );
}

function setUpLegacyContent(): void {
  sqlDb.run(
    `INSERT INTO lessons (id, slug, title_nl, title_surayt_lat, title_surayt_serto, location_theme, order_index, description_nl)
     VALUES (?, 'legacy', 'x', 'x', 'x', 'x', 1, 'x')`,
    [LEGACY_LESSON]
  );
  insertWord("w_legacy_studied", "legacy_a", LEGACY_LESSON);
  insertStudiedCard("w_legacy_studied");
  sqlDb.run(
    `INSERT INTO sentences (id, surayt_lat, surayt_serto, surayt_serto_unvocalized, translation_nl, translation_en, translation_de, category, word_tokens_json)
     VALUES ('s_removed', 'x', 'x', 'x', 'x', 'x', 'x', 'dialoog', '[]')`
  );
  insertStudiedCard("s_removed", { type: "sentence" });
}

describe("content sync and the SRS registry", () => {
  test("removed sentences and legacy lessons keep their studied cards archived with logs", () => {
    setUpLegacyContent();
    sync(makeSeed());
    expect(archived()).toEqual(["s_removed", "w_legacy_studied"]);
    expect(all("SELECT id FROM words")).toEqual([{ id: "w_kept" }]);
    expect(all("SELECT count(*) AS n FROM srs_review_logs")).toEqual([{ n: 2 }]);

    sync(makeSeed({ words: [seedWord("w_kept"), seedWord("w_legacy_studied", "legacy_a")] }));
    expect(archived()).toEqual(["s_removed"]);
  });

  test("a studied word that left the course stays usable and is not archived", () => {
    insertWord("w_dropped");
    insertStudiedCard("w_dropped");
    sync(makeSeed());
    expect(archived()).toEqual([]);
    expect(all("SELECT id FROM words ORDER BY id")).toEqual([
      { id: "w_dropped" },
      { id: "w_kept" },
    ]);
  });

  test("a failing statement later in the sync also rolls the archive back", () => {
    setUpLegacyContent();
    const before = all("SELECT * FROM srs_cards ORDER BY item_id");
    const raw = createRawSqliteAdapter(sqlDb);
    const failing = {
      ...raw,
      runSync(source: string, params?: never) {
        if (source.includes("'content_version'")) throw new Error("disk full");
        return raw.runSync(source, params);
      },
    };
    expect(() => upsertBundledContent(failing, makeSeed(), 99)).toThrow("disk full");
    expect(all("SELECT * FROM srs_cards ORDER BY item_id")).toEqual(before);
    expect(archived()).toEqual([]);
  });

  test("merging two studied cards keeps the memory state of the latest review", () => {
    insertWord("w_old", "same");
    insertWord("w_new", "same");
    insertStudiedCard("w_old", {
      stability: 40,
      difficulty: 8,
      interval: 40,
      lapses: 2,
      lastReviewedAt: 100,
    });
    insertStudiedCard("w_new", {
      stability: 5,
      difficulty: 3,
      interval: 5,
      lapses: 1,
      lastReviewedAt: 200,
    });
    sync(makeSeed({ words: [seedWord("w_new", "same")] }));
    expect(
      all(
        "SELECT item_id, stability, difficulty, interval_days, lapses, total_reviews, total_correct, last_reviewed_at, next_review_at FROM srs_cards"
      )
    ).toEqual([
      {
        item_id: "w_new",
        stability: 5,
        difficulty: 3,
        interval_days: 5,
        lapses: 3,
        total_reviews: 6,
        total_correct: 4,
        last_reviewed_at: 200,
        next_review_at: 1200,
      },
    ]);
    // Both histories now count for the surviving word.
    expect(all("SELECT item_id, skill_pillar, passed_at FROM srs_item_pillars")).toEqual([
      { item_id: "w_new", skill_pillar: "listening", passed_at: 200 },
    ]);
  });

  test("the merged state is the same when the removed word was reviewed last", () => {
    insertWord("w_old", "same");
    insertWord("w_new", "same");
    insertStudiedCard("w_old", { stability: 5, difficulty: 3, interval: 5, lastReviewedAt: 200 });
    insertStudiedCard("w_new", { stability: 40, difficulty: 8, interval: 40, lastReviewedAt: 100 });
    sync(makeSeed({ words: [seedWord("w_new", "same")] }));
    expect(
      all("SELECT stability, difficulty, interval_days, next_review_at FROM srs_cards")
    ).toEqual([{ stability: 5, difficulty: 3, interval_days: 5, next_review_at: 1200 }]);
  });
});

describe("content version 32 on an existing install", () => {
  const BOCU = "w_u10_bocu_c7500a";

  test("updates the translations, keeps progress and makes them searchable", async () => {
    const SQL = await initSqlJs({
      locateFile: (file: string) => require.resolve(`sql.js/dist/${file}`),
    });
    const bytes = fs.readFileSync(path.resolve(__dirname, "../../../assets/database/surayt.db"));
    const seedDb = new SQL.Database(bytes);
    const localDb = new SQL.Database(bytes);
    const local = createRawSqliteAdapter(localDb);
    ensureSchemaV2(local);
    ensureSrsSchema(local);
    localDb.run("UPDATE app_meta SET value = '31' WHERE key = 'content_version'");
    localDb.run("UPDATE words SET translation_nl = 'alstubleft' WHERE id = ?", [BOCU]);
    localDb.run(
      "UPDATE srs_cards SET status = 'review', repetitions = 2, total_reviews = 3 WHERE item_id = ?",
      [BOCU]
    );
    localDb.run(
      `INSERT INTO srs_review_logs (item_id, skill_pillar, rating, is_correct, response_time_ms, reviewed_at)
       VALUES (?, 'listening', 3, 1, 1000, 10)`,
      [BOCU]
    );
    const progress = () => [
      local.getAllSync("SELECT * FROM srs_cards WHERE item_id = ?", [BOCU]),
      local.getAllSync("SELECT * FROM srs_review_logs WHERE item_id = ?", [BOCU]),
    ];
    const before = progress();

    upsertBundledContent(local, readSeedContentTables(createRawSqliteAdapter(seedDb)), 32);

    expect(progress()).toEqual(before);
    const catalog = new WordRepository(
      drizzle(localDb, { schema }) as never
    ).getDictionaryCatalog();
    const found = filterPreparedEntries(prepareDictionaryEntries(catalog), "alstublieft", "all");
    expect(found.map((item) => item.entry.word.id)).toEqual(
      expect.arrayContaining([BOCU, "w_u10_fqu_2d94bb", "w_u23_fquu_cf990f"])
    );
    seedDb.close();
    localDb.close();
  });
});
