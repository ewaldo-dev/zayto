import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { LessonRepository, WordRepository } from "../../../src/core/db/repositories";
import { lessons, lessonWords, srsCards, words } from "../../../src/db/schema";

function makeLesson(id: string, orderIndex: number) {
  return {
    id,
    slug: id,
    titleNl: id,
    titleSuraytLat: id,
    titleSuraytSerto: "",
    locationTheme: "Midyat",
    orderIndex,
    coursePart: 1,
    sourceSection: `${orderIndex}.1`,
    descriptionNl: id,
  };
}

function makeWord(id: string, lessonId: string) {
  return {
    id,
    lessonId,
    suraytLat: id,
    suraytLatSearch: id,
    suraytSerto: "ܫܠܳܡܐ",
    suraytSertoUnvocalized: "ܫܠܡܐ",
    partOfSpeech: "noun",
    translationNl: id,
    translationEn: id,
    translationDe: "",
    audioUrl: `${id}.mp3`,
    category: "alledaags",
  };
}

describe("word SRS joins require item_type = 'word'", () => {
  test("sentence SRS cards sharing a word id are ignored by word progress, catalog, and spiral ordering", async () => {
    const { db } = await createTestDrizzleDb();
    db.insert(lessons)
      .values([makeLesson("lesson_prev", 1), makeLesson("lesson_current", 3)])
      .run();
    db.insert(words)
      .values([makeWord("w_collision", "lesson_prev"), makeWord("w_normal", "lesson_prev")])
      .run();
    db.insert(lessonWords)
      .values([
        { lessonId: "lesson_prev", wordId: "w_collision", orderIndex: 1 },
        { lessonId: "lesson_prev", wordId: "w_normal", orderIndex: 2 },
      ])
      .run();
    db.insert(srsCards)
      .values([
        {
          itemId: "w_collision",
          itemType: "sentence",
          status: "review",
          repetitions: 5,
          lapses: 99,
          meaningQualified: 1,
          nextReviewAt: 0,
          lastReviewedAt: 1000,
        },
        {
          itemId: "w_normal",
          itemType: "word",
          status: "learning",
          repetitions: 2,
          lapses: 3,
          meaningQualified: 1,
          nextReviewAt: 0,
          lastReviewedAt: 500,
        },
      ])
      .run();

    const wordRepo = new WordRepository(db as any);
    const lessonRepo = new LessonRepository(db as any);

    const progress = lessonRepo.getAllWithProgress().find((l) => l.id === "lesson_prev");
    expect(progress?.totalWords).toBe(2);
    expect(progress?.learnedWords).toBe(1);

    const catalog = wordRepo.getDictionaryCatalog();
    const collisionEntry = catalog.find((e) => e.word.id === "w_collision");
    expect(collisionEntry?.learningState).toBe("new");
    expect(collisionEntry?.repetitions).toBe(0);

    const spiralIds = wordRepo.getSpiralReviewWords(3, 10).map((w) => w.id);
    // The sentence card does not make the word learned, so it is no spiral review word.
    expect(spiralIds).toEqual(["w_normal"]);
  });
});
