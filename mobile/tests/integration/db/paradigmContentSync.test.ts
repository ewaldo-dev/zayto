import { asc } from "drizzle-orm";
import initSqlJs from "sql.js";
import {
  ensureRuntimeTables,
  ensureSchemaV2,
  type RawSqliteDb,
} from "../../../src/db/clientSchemaBootstrap";
import { paradigmForms, paradigms } from "../../../src/db/schema";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { createRawSqliteAdapter } from "../../setup/rawSqliteAdapter";

const OBJECTS_SQL =
  "SELECT name FROM sqlite_master WHERE name LIKE '%paradigm%' AND name NOT LIKE 'sqlite_%' ORDER BY name";
const OBJECTS = ["idx_paradigm_forms_word_id", "paradigm_forms", "paradigms"];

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
      sqlDb.exec("DROP TABLE IF EXISTS paradigm_forms; DROP TABLE IF EXISTS paradigms;");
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
    ["no Serto", "'fahimo', NULL, 'zij verstond', 'learner', NULL"],
    ["empty Serto", "'fahimo', '', 'zij verstond', 'learner', NULL"],
    ["no Dutch", "'fahimo', 'ܦܰܗܝܡܐ', NULL, 'learner', NULL"],
    ["an empty card link", "'fahimo', 'ܦܰܗܝܡܐ', 'zij verstond', 'learner', ''"],
    ["an unknown origin", "'fahimo', 'ܦܰܗܝܡܐ', 'zij verstond', 'other', NULL"],
  ])("refuses a form with %s", async (_, values) => {
    const { sqlDb } = await createTestDrizzleDb();
    try {
      sqlDb.exec(INSERT_PARADIGMS);
      expect(() =>
        sqlDb.exec(`INSERT INTO paradigm_forms VALUES ('par_fhm_i_past', '3sg_f', ${values}, 1)`)
      ).toThrow(/constraint failed/);
    } finally {
      sqlDb.close();
    }
  });
});
