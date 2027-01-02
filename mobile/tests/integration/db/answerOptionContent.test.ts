import fs from "fs";
import path from "path";
import initSqlJs, { Database as SqlJsDatabase } from "sql.js";
import { drizzle } from "drizzle-orm/sql-js";
import * as schema from "../../../src/db/schema";
import { buildLengthMatchedDialogueOptions } from "../../../src/engine/dialogueSelector";
import { isSameSentenceMeaning, isSameWordMeaning } from "../../../src/engine/dutchMeaningModel";
import { buildOptionsForWord } from "../../../src/engine/lessonRoundBuilder";

const DB_PATH = path.resolve(__dirname, "../../../assets/database/surayt.db");
const LESSON = "lesson_10_muklo";

let sqlDb: SqlJsDatabase;

beforeAll(async () => {
  const SQL = await initSqlJs({
    locateFile: (file: string) => require.resolve(`sql.js/dist/${file}`),
  });
  sqlDb = new SQL.Database(fs.readFileSync(DB_PATH));
});

afterAll(() => sqlDb.close());

function loadContent() {
  const db = drizzle(sqlDb, { schema });
  const words = new Map(
    db
      .select()
      .from(schema.words)
      .all()
      .map((w) => [w.id, w])
  );
  const lessons = new Map<string, schema.WordRow[]>();
  for (const link of db.select().from(schema.lessonWords).all()) {
    const word = words.get(link.wordId);
    if (word) lessons.set(link.lessonId, [...(lessons.get(link.lessonId) ?? []), word]);
  }
  return { words, lessons, sentences: db.select().from(schema.sentences).all() };
}

describe("bundled content never yields two readings of one answer", () => {
  it.each([false, true])(
    "gives every lesson word four distinct options (listening: %s)",
    (listening) => {
      const { words, lessons } = loadContent();
      const problems: string[] = [];
      for (const [lessonId, lessonWords] of lessons) {
        for (const target of lessonWords) {
          const options = buildOptionsForWord(target, lessonWords, "nl", listening);
          const labels = options.map((o) => words.get(o.wordId!)!.translationNl);
          const collides = labels.some((a, i) =>
            labels.slice(i + 1).some((b) => isSameWordMeaning(a, b))
          );
          if (options.length !== 4 || collides) {
            problems.push(`${lessonId}: ${labels.join(" / ")}`);
          }
        }
      }
      expect(problems).toEqual([]);
    }
  );

  it("never shows the two please-words of the food lesson together", () => {
    const { words, lessons } = loadContent();
    const lessonWords = lessons.get(LESSON)!;
    const bocu = words.get("w_u10_bocu_c7500a")!;
    for (let i = 0; i < 100; i += 1) {
      const ids = buildOptionsForWord(bocu, lessonWords, "nl").map((o) => o.wordId);
      expect(ids).not.toContain("w_u10_fqu_2d94bb");
    }
  });

  it("never offers two sentences with the same meaning in the food dialogue", () => {
    const { sentences } = loadContent();
    const byId = new Map(sentences.map((s) => [s.id, s]));
    const pool = sentences.filter((s) => s.id.startsWith("s_u10_"));
    for (const id of ["s_u10_d345268e6d", "s_u10_3e05401166"]) {
      for (let i = 0; i < 100; i += 1) {
        const labels = buildLengthMatchedDialogueOptions(byId.get(id)!, pool).map(
          (o) => o.labelPrimary
        );
        expect(labels).toHaveLength(4);
        labels.forEach((a, index) =>
          labels.slice(index + 1).forEach((b) => expect(isSameSentenceMeaning(a, b)).toBe(false))
        );
      }
    }
  });
});
