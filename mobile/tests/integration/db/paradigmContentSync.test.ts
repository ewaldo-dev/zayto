import { asc } from "drizzle-orm";
import initSqlJs, { type Database as SqlJsDatabase } from "sql.js";
import {
  readSeedContentTables,
  type SeedContentTables,
  upsertBundledContent,
} from "../../../src/db/clientContentSync";
import {
  ensureRuntimeTables,
  ensureSchemaV2,
  type RawSqliteDb,
} from "../../../src/db/clientSchemaBootstrap";
import { insertBatched, PARADIGM_DDL } from "../../../src/db/paradigmContent";
import { paradigmForms, paradigms } from "../../../src/db/schema";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { createRawSqliteAdapter } from "../../setup/rawSqliteAdapter";

const OBJECTS_SQL =
  "SELECT name FROM sqlite_master WHERE name LIKE '%paradigm%' AND name NOT LIKE 'sqlite_%' ORDER BY name";
const OBJECTS = [
  "idx_paradigm_forms_word_id",
  "lesson_paradigms",
  "paradigm_form_progress",
  "paradigm_forms",
  "paradigms",
];

const INSERT_PARADIGMS = `
  INSERT INTO paradigms VALUES
    ('par_fhm_i_past', 'verb', 'verstaan', 'fhm', 'I', 'past', NULL, 1),
    ('par_color_wit', 'color', 'wit', NULL, NULL, NULL, NULL, 2);
`;

function objectNames(raw: RawSqliteDb): string[] {
  return raw.getAllSync<{ name: string }>(OBJECTS_SQL).map((row) => row.name);
}

describe("paradigm tables", () => {
  test("ensureRuntimeTables creates them in an old database, also when it runs twice", async () => {
    const SQL = await initSqlJs({
      locateFile: (file: string) => require.resolve(`sql.js/dist/${file}`),
    });
    const sqlDb = new SQL.Database();
    try {
      sqlDb.exec("CREATE TABLE words (id TEXT PRIMARY KEY); CREATE TABLE lessons (id TEXT);");
      const raw = createRawSqliteAdapter(sqlDb);
      expect(objectNames(raw)).toEqual([]);
      ensureRuntimeTables(raw, { enableWal: false });
      ensureRuntimeTables(raw, { enableWal: false });
      expect(objectNames(raw)).toEqual(OBJECTS);
    } finally {
      sqlDb.close();
    }
  });

  test("ensureSchemaV2 creates them before a content update", async () => {
    const { sqlDb } = await createTestDrizzleDb();
    try {
      sqlDb.exec(`DROP TABLE IF EXISTS lesson_paradigms; DROP TABLE IF EXISTS paradigm_form_progress;
        DROP TABLE IF EXISTS paradigm_forms; DROP TABLE IF EXISTS paradigms;`);
      const raw = createRawSqliteAdapter(sqlDb);
      ensureSchemaV2(raw);
      ensureSchemaV2(raw);
      expect(objectNames(raw)).toEqual(OBJECTS);
    } finally {
      sqlDb.close();
    }
  });

  test("Drizzle reads every field, and null where a value is absent", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    try {
      sqlDb.exec(`${INSERT_PARADIGMS}
        INSERT INTO paradigm_forms VALUES
          ('par_fhm_i_past', '3sg_f', 'fahimo', 'ܦܰܗܝܡܐ', 'zij verstond', 'learner', NULL, 1);`);
      expect(db.select().from(paradigms).orderBy(asc(paradigms.orderIndex)).all()).toEqual([
        {
          id: "par_fhm_i_past",
          kind: "verb",
          nameNl: "verstaan",
          root: "fhm",
          stem: "I",
          tense: "past",
          noteNl: null,
          orderIndex: 1,
        },
        {
          id: "par_color_wit",
          kind: "color",
          nameNl: "wit",
          root: null,
          stem: null,
          tense: null,
          noteNl: null,
          orderIndex: 2,
        },
      ]);
      expect(db.select().from(paradigmForms).all()).toEqual([
        {
          paradigmId: "par_fhm_i_past",
          person: "3sg_f",
          suraytLat: "fahimo",
          suraytSerto: "ܦܰܗܝܡܐ",
          translationNl: "zij verstond",
          origin: "learner",
          wordId: null,
          orderIndex: 1,
        },
      ]);
    } finally {
      sqlDb.close();
    }
  });

  test.each([
    ["no Serto", "'3sg_f', 'fahimo', NULL, 'zij verstond', 'learner', NULL"],
    ["empty Serto", "'3sg_f', 'fahimo', '', 'zij verstond', 'learner', NULL"],
    ["no Dutch", "'3sg_f', 'fahimo', 'ܦܰܗܝܡܐ', NULL, 'learner', NULL"],
    ["an empty person", "'', 'fahimo', 'ܦܰܗܝܡܐ', 'zij verstond', 'learner', NULL"],
    ["an empty card link", "'3sg_f', 'fahimo', 'ܦܰܗܝܡܐ', 'zij verstond', 'learner', ''"],
    ["an unknown origin", "'3sg_f', 'fahimo', 'ܦܰܗܝܡܐ', 'zij verstond', 'other', NULL"],
  ])("refuses a form with %s", async (_, values) => {
    const { sqlDb } = await createTestDrizzleDb();
    try {
      sqlDb.exec(INSERT_PARADIGMS);
      expect(() =>
        sqlDb.exec(`INSERT INTO paradigm_forms VALUES ('par_fhm_i_past', ${values}, 1)`)
      ).toThrow(/constraint failed/);
    } finally {
      sqlDb.close();
    }
  });

  test.each([
    ["an unknown kind", "'par_bad', 'noun', 'x', NULL, NULL, NULL, NULL, 9"],
    ["an unknown tense", "'par_bad', 'verb', 'x', 'fhm', 'I', 'future', NULL, 9"],
  ])("refuses a paradigm with %s", async (_, values) => {
    const { sqlDb } = await createTestDrizzleDb();
    try {
      expect(() => sqlDb.exec(`INSERT INTO paradigms VALUES (${values})`)).toThrow(
        /constraint failed/
      );
    } finally {
      sqlDb.close();
    }
  });
});

async function openSeed(version: number | null, extraSql = ""): Promise<SqlJsDatabase> {
  const SQL = await initSqlJs({
    locateFile: (file: string) => require.resolve(`sql.js/dist/${file}`),
  });
  const sqlDb = new SQL.Database();
  sqlDb.exec(`
    CREATE TABLE lessons (id TEXT); INSERT INTO lessons VALUES ('l1');
    CREATE TABLE words (id TEXT); INSERT INTO words VALUES ('w1');
  `);
  if (version !== null) {
    sqlDb.exec(`CREATE TABLE app_meta (key TEXT, value TEXT);
      INSERT INTO app_meta VALUES ('content_version', '${version}');`);
  }
  if (extraSql) sqlDb.exec(extraSql);
  return sqlDb;
}

const INSERT_FORMS = `
  INSERT INTO paradigm_forms VALUES
    ('par_fhm_i_past', '3sg_m', 'fahëm', 'ܦܰܗܷܡ', 'hij verstond', 'learner', NULL, 1);
`;

describe("reading the paradigms of the bundled database", () => {
  test.each([36, null])("skips them in a bundled database of version %s", async (version) => {
    const sqlDb = await openSeed(version);
    expect(readSeedContentTables(createRawSqliteAdapter(sqlDb)).paradigmContent).toBeUndefined();
    sqlDb.close();
  });

  test.each([
    ["both tables are absent from version 37", 37, ""],
    [
      "only the forms are absent",
      36,
      `${PARADIGM_DDL} DROP TABLE paradigm_forms; ${INSERT_PARADIGMS}`,
    ],
    ["only the paradigms are absent", 36, `${PARADIGM_DDL} DROP TABLE paradigms;`],
    ["both tables are empty", 36, PARADIGM_DDL],
    ["only the forms are empty", 37, `${PARADIGM_DDL} ${INSERT_PARADIGMS}`],
  ])("fails when %s", async (_, version, sql) => {
    const sqlDb = await openSeed(version, sql);
    expect(() => readSeedContentTables(createRawSqliteAdapter(sqlDb))).toThrow(/paradigm/);
    sqlDb.close();
  });

  test("reads both tables", async () => {
    const sqlDb = await openSeed(37, `${PARADIGM_DDL} ${INSERT_PARADIGMS} ${INSERT_FORMS}`);
    const { paradigmContent } = readSeedContentTables(createRawSqliteAdapter(sqlDb));
    expect(paradigmContent?.paradigms).toHaveLength(2);
    expect(paradigmContent?.forms).toHaveLength(1);
    sqlDb.close();
  });
});

describe("updating the paradigms of a learner", () => {
  const word = (id: string, translation = "verstaan") => ({
    id,
    lesson_id: null,
    surayt_lat: id,
    surayt_lat_search: id,
    surayt_serto: id,
    surayt_serto_unvocalized: id,
    part_of_speech: "verb",
    translation_nl: translation,
    translation_en: "",
    translation_de: "",
    category: "overig",
  });
  const paradigm = (id: string, order: number) => ({
    id,
    kind: "fixed" as const,
    name_nl: id,
    root: null,
    stem: null,
    tense: null,
    note_nl: null,
    order_index: order,
  });
  const form = (paradigmId: string, person: string, order: number, wordId: string | null) => ({
    paradigm_id: paradigmId,
    person,
    surayt_lat: `${paradigmId} ${person}`,
    surayt_serto: "ܦܰܗܷܡ",
    translation_nl: "hij verstond",
    origin: "learner" as const,
    word_id: wordId,
    order_index: order,
  });
  const FULL = {
    paradigms: [paradigm("a", 1), paradigm("b", 2)],
    forms: [form("a", "1sg", 1, "w_foham"), form("a", "2sg", 2, null), form("b", "1sg", 1, null)],
    lessonParadigms: [],
  };
  const makeSeed = (overrides: Partial<SeedContentTables> = {}) =>
    ({
      lessons: [],
      words: [word("w_foham")],
      lessonWords: [],
      sentences: [],
      sentenceWords: [],
      conjugations: [],
      alphabetLetters: [],
      alphabetVowels: [],
      grammarSections: [],
      cultureNotes: [],
      readingTexts: [],
      lessonExercises: [],
      paradigmContent: FULL,
      ...overrides,
    }) as unknown as SeedContentTables;

  const rows = (raw: RawSqliteDb) => ({
    paradigms: raw.getAllSync("SELECT * FROM paradigms ORDER BY order_index"),
    forms: raw.getAllSync("SELECT * FROM paradigm_forms ORDER BY paradigm_id, order_index"),
    lessonParadigms: raw.getAllSync("SELECT * FROM lesson_paradigms"),
  });
  const version = (raw: RawSqliteDb) =>
    raw.getFirstSync<{ value: string }>("SELECT value FROM app_meta WHERE key = 'content_version'")
      ?.value;

  let sqlDb: SqlJsDatabase;
  let raw: RawSqliteDb;
  // On a phone foreign keys are still off during the update; on other handles they may be on.
  describe.each(["ON", "OFF"])("with foreign keys %s", (foreignKeys) => {
    beforeEach(async () => {
      ({ sqlDb } = await createTestDrizzleDb());
      sqlDb.exec(`PRAGMA foreign_keys = ${foreignKeys}`);
      raw = createRawSqliteAdapter(sqlDb);
    });
    afterEach(() => sqlDb.close());

    test("fills both tables, and running it twice changes nothing", () => {
      upsertBundledContent(raw, makeSeed(), 37);
      expect(rows(raw)).toEqual(FULL);
      upsertBundledContent(raw, makeSeed(), 38);
      expect(rows(raw)).toEqual(FULL);
    });

    test("removes a paradigm and a form that left the course", () => {
      upsertBundledContent(raw, makeSeed(), 37);
      const smaller = {
        ...FULL,
        paradigms: [paradigm("a", 1)],
        forms: [form("a", "2sg", 1, null)],
      };
      upsertBundledContent(raw, makeSeed({ paradigmContent: smaller }), 38);
      expect(rows(raw)).toEqual(smaller);
    });

    test("keeps the paradigms and their card links when only words change", () => {
      upsertBundledContent(raw, makeSeed(), 37);
      const words = [word("w_foham", "begrijpen")] as unknown as SeedContentTables["words"];
      upsertBundledContent(raw, makeSeed({ words, paradigmContent: undefined }), 38);
      expect(raw.getAllSync("SELECT translation_nl FROM words")).toEqual([
        { translation_nl: "begrijpen" },
      ]);
      expect(rows(raw)).toEqual(FULL);
    });

    test("rolls everything back when a form fails halfway", () => {
      upsertBundledContent(raw, makeSeed(), 37);
      const broken = {
        paradigms: [paradigm("c", 1)],
        lessonParadigms: [],
        forms: [form("c", "1sg", 1, null), { ...form("c", "2sg", 2, null), surayt_serto: "" }],
      };
      expect(() => upsertBundledContent(raw, makeSeed({ paradigmContent: broken }), 38)).toThrow(
        /constraint failed/
      );
      expect(rows(raw)).toEqual(FULL);
      expect(version(raw)).toBe("37");
    });

    test("leaves the review cards alone", () => {
      upsertBundledContent(raw, makeSeed(), 37);
      const cards = () => raw.getAllSync("SELECT * FROM srs_cards ORDER BY 1");
      const before = cards();
      expect(before.length).toBeGreaterThan(0);
      upsertBundledContent(raw, makeSeed(), 38);
      expect(cards()).toEqual(before);
    });

    test("inserts across multiple batches and ignores empty input in insertBatched", () => {
      insertBatched(raw, "paradigms", ["id", "kind", "name_nl", "order_index"], []);
      const manyParadigms = Array.from({ length: 130 }, (_, idx) => paradigm(`p_${idx}`, idx + 1));
      const manyForms = manyParadigms.map((p) => form(p.id, "1sg", 1, null));
      upsertBundledContent(
        raw,
        makeSeed({ paradigmContent: { ...FULL, paradigms: manyParadigms, forms: manyForms } }),
        38
      );
      expect(rows(raw).paradigms).toHaveLength(130);
      expect(rows(raw).forms).toHaveLength(130);
    });

    test("prunes removed static content and conjugations while preserving conjugation ids", () => {
      const initial = makeSeed({
        conjugations: [
          {
            word_id: "w_foham",
            tense: "present",
            person: "1sg",
            surayt_lat: "fohamno",
            surayt_serto: "ܦܳܗܰܡܢܐ",
          },
          {
            word_id: "w_foham",
            tense: "present",
            person: "2sg",
            surayt_lat: "fohmat",
            surayt_serto: "ܦܳܗܡܰܬ",
          },
        ],
        readingTexts: [
          {
            id: "read_1",
            order_index: 1,
            source_section: "3.1",
            title_surayt_lat: "A",
            title_surayt_serto: "",
            title_nl: "A",
            paragraphs_json: "[]",
            commentary_nl: "",
            exercises_json: "[]",
          },
          {
            id: "read_2",
            order_index: 2,
            source_section: "3.2",
            title_surayt_lat: "B",
            title_surayt_serto: "",
            title_nl: "B",
            paragraphs_json: "[]",
            commentary_nl: "",
            exercises_json: "[]",
          },
        ],
      });
      upsertBundledContent(raw, initial, 37);
      const keepIdBefore = raw.getFirstSync<{ id: number }>(
        "SELECT id FROM verb_conjugations WHERE person = '1sg'"
      )?.id;
      expect(keepIdBefore).toBeDefined();

      const updated = makeSeed({
        conjugations: [initial.conjugations[0]],
        readingTexts: [initial.readingTexts[0]],
      });
      upsertBundledContent(raw, updated, 38);

      const remainingConj = raw.getAllSync<{ id: number; person: string }>(
        "SELECT id, person FROM verb_conjugations"
      );
      expect(remainingConj).toEqual([{ id: keepIdBefore, person: "1sg" }]);
      expect(raw.getAllSync<{ id: string }>("SELECT id FROM reading_texts")).toEqual([
        { id: "read_1" },
      ]);

      // Empty seed list must never wipe existing rows (safe for partial test seeds).
      upsertBundledContent(raw, makeSeed({ conjugations: [], readingTexts: [] }), 39);
      expect(raw.getAllSync("SELECT id FROM verb_conjugations")).toHaveLength(1);
      expect(raw.getAllSync("SELECT id FROM reading_texts")).toHaveLength(1);
    });
  });
});
