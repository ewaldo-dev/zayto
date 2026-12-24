import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { LessonRepository, WordRepository } from "../../../src/core/db/repositories";
import { examResults, lessons, lessonWords, srsCards, words } from "../../../src/db/schema";

function makeLesson(id: string, orderIndex: number, coursePart = 1) {
  return {
    id,
    slug: id,
    titleNl: id,
    titleSuraytLat: id,
    titleSuraytSerto: "",
    locationTheme: "Midyat",
    orderIndex,
    coursePart,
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

describe("dictionary progress queries", () => {
  test("active lesson lookup picks a needs_remediation lesson ahead of later in-progress lessons", async () => {
    const { db } = await createTestDrizzleDb();
    db.insert(lessons)
      .values([
        makeLesson("lesson_1", 1),
        makeLesson("lesson_2", 2),
        makeLesson("lesson_3", 3),
        makeLesson("lesson_parked", 98, 0),
      ])
      .run();
    db.insert(words)
      .values([
        makeWord("w_1", "lesson_1"),
        makeWord("w_2", "lesson_2"),
        makeWord("w_3", "lesson_3"),
        makeWord("w_parked", "lesson_parked"),
      ])
      .run();
    db.insert(lessonWords)
      .values([
        { lessonId: "lesson_1", wordId: "w_1", orderIndex: 1 },
        { lessonId: "lesson_2", wordId: "w_2", orderIndex: 1 },
        { lessonId: "lesson_3", wordId: "w_3", orderIndex: 1 },
        { lessonId: "lesson_parked", wordId: "w_parked", orderIndex: 1 },
      ])
      .run();
    db.insert(examResults)
      .values([
        {
          examKey: "chapter_lesson_1",
          examType: "chapter",
          passed: 1,
          bestScore: 90,
          attempts: 1,
          needsRemediation: 0,
        },
        {
          examKey: "chapter_lesson_2",
          examType: "chapter",
          passed: 0,
          bestScore: 60,
          attempts: 1,
          needsRemediation: 1,
        },
      ])
      .run();
    db.insert(srsCards)
      .values([
        {
          itemId: "w_3",
          itemType: "word",
          status: "learning",
          repetitions: 1,
          meaningQualified: 1,
          nextReviewAt: 0,
        },
        {
          itemId: "w_parked",
          itemType: "word",
          status: "learning",
          repetitions: 1,
          meaningQualified: 1,
          nextReviewAt: 0,
        },
      ])
      .run();

    const repo = new LessonRepository(db as any);
    expect(repo.getActivePathLessonOrderIndex()).toBe(2);
  });

  test("active lesson lookup ignores parked lessons and returns null when all active lessons passed", async () => {
    const { db } = await createTestDrizzleDb();
    db.insert(lessons)
      .values([makeLesson("lesson_1", 1), makeLesson("lesson_parked", 98, 0)])
      .run();
    db.insert(words)
      .values([makeWord("w_1", "lesson_1"), makeWord("w_parked", "lesson_parked")])
      .run();
    db.insert(lessonWords)
      .values([
        { lessonId: "lesson_1", wordId: "w_1", orderIndex: 1 },
        { lessonId: "lesson_parked", wordId: "w_parked", orderIndex: 1 },
      ])
      .run();
    db.insert(examResults)
      .values({
        examKey: "chapter_lesson_1",
        examType: "chapter",
        passed: 1,
        bestScore: 90,
        attempts: 1,
        needsRemediation: 0,
      })
      .run();
    db.insert(srsCards)
      .values({
        itemId: "w_parked",
        itemType: "word",
        status: "learning",
        repetitions: 1,
        meaningQualified: 1,
        nextReviewAt: 0,
      })
      .run();

    const repo = new LessonRepository(db as any);
    expect(repo.getActivePathLessonOrderIndex()).toBeNull();
  });

  test("active lesson lookup skips empty active lessons before a playable unfinished lesson", async () => {
    const { db } = await createTestDrizzleDb();
    db.insert(lessons)
      .values([makeLesson("lesson_empty", 1), makeLesson("lesson_2", 2)])
      .run();
    db.insert(words).values(makeWord("w_2", "lesson_2")).run();
    db.insert(lessonWords)
      .values([{ lessonId: "lesson_2", wordId: "w_2", orderIndex: 1 }])
      .run();

    const repo = new LessonRepository(db as any);
    expect(repo.getActivePathLessonOrderIndex()).toBe(2);
  });

  test("active lesson lookup returns null when active lessons have no words", async () => {
    const { db } = await createTestDrizzleDb();
    db.insert(lessons)
      .values([makeLesson("lesson_empty", 1)])
      .run();

    const repo = new LessonRepository(db as any);
    expect(repo.getActivePathLessonOrderIndex()).toBeNull();
  });

  test("active lesson lookup falls back to words.lesson_id when lesson_words is empty", async () => {
    const { db } = await createTestDrizzleDb();
    db.insert(lessons).values(makeLesson("lesson_1", 1)).run();
    db.insert(words).values(makeWord("w_1", "lesson_1")).run();
    db.insert(srsCards)
      .values({
        itemId: "w_1",
        itemType: "word",
        status: "learning",
        repetitions: 1,
        meaningQualified: 1,
        nextReviewAt: 0,
      })
      .run();

    const repo = new LessonRepository(db as any);
    expect(repo.getActivePathLessonOrderIndex()).toBe(1);
    expect(repo.getAllWithProgress()[0].learnedWords).toBe(1);
  });

  test("dictionary progress signature changes for word cards only", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    const repo = new WordRepository(db as any);
    const initial = repo.getDictionaryProgressSignature();

    db.insert(srsCards)
      .values({
        itemId: "w_sentence_card",
        itemType: "sentence",
        status: "mastered",
        repetitions: 4,
        lapses: 3,
        meaningQualified: 1,
        nextReviewAt: 0,
        lastReviewedAt: 123,
      })
      .run();
    expect(repo.getDictionaryProgressSignature()).toBe(initial);

    db.insert(srsCards)
      .values({
        itemId: "w_word_card",
        itemType: "word",
        status: "new",
        repetitions: 0,
        meaningQualified: 0,
        nextReviewAt: 0,
      })
      .run();
    const added = repo.getDictionaryProgressSignature();
    expect(added).not.toBe(initial);

    sqlDb.run(
      "UPDATE srs_cards SET status = 'learning', repetitions = 1, meaning_qualified = 1 WHERE item_id = 'w_word_card'"
    );
    const learned = repo.getDictionaryProgressSignature();
    expect(learned).not.toBe(added);

    sqlDb.run("UPDATE srs_cards SET lapses = 2 WHERE item_id = 'w_word_card'");
    const lapsed = repo.getDictionaryProgressSignature();
    expect(lapsed).not.toBe(learned);

    sqlDb.run("UPDATE srs_cards SET status = 'relearning' WHERE item_id = 'w_word_card'");
    expect(repo.getDictionaryProgressSignature()).not.toBe(lapsed);
  });
});
