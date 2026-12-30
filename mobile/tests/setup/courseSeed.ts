import { lessons, lessonWords, words } from "../../src/db/schema";
import { createTestDrizzleDb } from "./createTestDrizzleDb";

type TestDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];

/** Seeds `lesson_<order>` chapters, each with `wordsPerLesson` words `w_<order>` or `w_<order>_<n>`. */
export function seedCourseLessons(db: TestDb, orders: readonly number[], wordsPerLesson = 1): void {
  for (const order of orders) {
    const id = `lesson_${order}`;
    db.insert(lessons)
      .values({
        id,
        slug: id,
        titleNl: id,
        titleSuraytLat: id,
        titleSuraytSerto: "",
        locationTheme: "Midyat",
        orderIndex: order,
        coursePart: 1,
        sourceSection: `${order}.1`,
        descriptionNl: id,
      })
      .run();
    for (let n = 1; n <= wordsPerLesson; n++) {
      const wordId = wordsPerLesson === 1 ? `w_${order}` : `w_${order}_${n}`;
      db.insert(words)
        .values({
          id: wordId,
          lessonId: id,
          suraytLat: wordId,
          suraytLatSearch: wordId,
          suraytSerto: "ܫܠܳܡܐ",
          suraytSertoUnvocalized: "ܫܠܡܐ",
          partOfSpeech: "noun",
          translationNl: wordId,
          translationEn: wordId,
          translationDe: "",
          audioUrl: `${wordId}.mp3`,
          category: "alledaags",
        })
        .run();
      db.insert(lessonWords).values({ lessonId: id, wordId, orderIndex: n }).run();
    }
  }
}
