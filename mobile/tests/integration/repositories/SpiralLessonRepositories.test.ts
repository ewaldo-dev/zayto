import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import {
  LessonRepository,
  StudyContentRepository,
  WordRepository,
} from "../../../src/core/db/repositories";
import { grammarSections, lessons, lessonWords, sentences, words } from "../../../src/db/schema";

describe("Spiral lesson repository integrity", () => {
  test("getSpiralReviewWords uses lesson_words so future spiral lessons never leak into earlier exams", async () => {
    const { db } = await createTestDrizzleDb();

    db.insert(lessons)
      .values([
        {
          id: "lesson_03_slomo",
          slug: "slomo",
          titleNl: "Hallo & bedankt",
          titleSuraytLat: "Šlomo",
          titleSuraytSerto: "ܫܠܳܡܐ",
          locationTheme: "Midyat",
          cefrLevel: "A1",
          orderIndex: 1,
          coursePart: 1,
          sourceSection: "1.3",
          descriptionNl: "Basis",
        },
        {
          id: "lesson_04_iqartho",
          slug: "iqartho",
          titleNl: "Familie",
          titleSuraytLat: "Iqarṯo",
          titleSuraytSerto: "ܐܝܩܰܪܬ݂ܐ",
          locationTheme: "Midyat",
          cefrLevel: "A1",
          orderIndex: 2,
          coursePart: 1,
          sourceSection: "1.4",
          descriptionNl: "Familie",
        },
        {
          id: "lesson_03b_voorstellen",
          slug: "voorstellen",
          titleNl: "Voorstellen",
          titleSuraytLat: "Aydarbo hat?",
          titleSuraytSerto: "ܐܰܝܕܰܪܒܐ",
          locationTheme: "Midyat",
          cefrLevel: "A1",
          orderIndex: 5,
          coursePart: 1,
          sourceSection: "1.3.2",
          descriptionNl: "Voorstellen",
        },
      ])
      .run();

    // Both words still have legacy parent words.lesson_id = 'lesson_03_slomo',
    // but w_future is mapped to lesson_03b_voorstellen (order_index 5) in lesson_words.
    db.insert(words)
      .values([
        {
          id: "w_early",
          lessonId: "lesson_03_slomo",
          suraytLat: "šlomo",
          suraytLatSearch: "slomo",
          suraytSerto: "ܫܠܳܡܐ",
          suraytSertoUnvocalized: "ܫܠܡܐ",
          partOfSpeech: "interjection",
          translationNl: "hallo",
          translationEn: "hello",
          translationDe: "",
          cefrLevel: "A1",
          category: "alledaags",
        },
        {
          id: "w_future",
          lessonId: "lesson_03_slomo",
          suraytLat: "aydarbo hat",
          suraytLatSearch: "aydarbo hat",
          suraytSerto: "ܐܰܝܕܰܪܒܐ",
          suraytSertoUnvocalized: "ܐܝܕܪܒܐ",
          partOfSpeech: "phrase",
          translationNl: "hoe gaat het",
          translationEn: "how are you",
          translationDe: "",
          cefrLevel: "A1",
          category: "alledaags",
        },
      ])
      .run();

    db.insert(lessonWords)
      .values([
        { lessonId: "lesson_03_slomo", wordId: "w_early", orderIndex: 1 },
        { lessonId: "lesson_03b_voorstellen", wordId: "w_future", orderIndex: 1 },
      ])
      .run();

    const wordRepo = new WordRepository(db as any);
    const spiralForChapter2 = wordRepo.getSpiralReviewWords(2, 10);
    expect(spiralForChapter2.map((w) => w.id)).toEqual(["w_early"]);
  });

  test("spiral child lessons inherit parent chapter dialogues and grammar notes when empty", async () => {
    const { db } = await createTestDrizzleDb();

    db.insert(lessons)
      .values([
        {
          id: "lesson_03_slomo",
          slug: "slomo",
          titleNl: "Hallo & bedankt",
          titleSuraytLat: "Šlomo",
          titleSuraytSerto: "ܫܠܳܡܐ",
          locationTheme: "Midyat",
          cefrLevel: "A1",
          orderIndex: 1,
          coursePart: 1,
          sourceSection: "1.3",
          descriptionNl: "Basis",
        },
        {
          id: "lesson_03b_voorstellen",
          slug: "voorstellen",
          titleNl: "Voorstellen",
          titleSuraytLat: "Aydarbo hat?",
          titleSuraytSerto: "ܐܰܝܕܰܪܒܐ",
          locationTheme: "Midyat",
          cefrLevel: "A1",
          orderIndex: 5,
          coursePart: 1,
          sourceSection: "1.3.2",
          descriptionNl: "Voorstellen",
        },
      ])
      .run();

    db.insert(sentences)
      .values({
        id: "s_03_1",
        lessonId: "lesson_03_slomo",
        sourceSection: "1.3.1",
        suraytLat: "Šlomo!",
        suraytSerto: "ܫܠܳܡܐ!",
        suraytSertoUnvocalized: "ܫܠܡܐ",
        translationNl: "Hallo!",
        translationEn: "Hello!",
        translationDe: "",
        cefrLevel: "A1",
        category: "dialoog",
        audioUrl: "https://textbook.surayt.com/files/1.mp3",
        audioVerified: 1,
        wordTokensJson: '["slomo"]',
      })
      .run();

    db.insert(grammarSections)
      .values({
        id: "g_03_1",
        lessonId: "lesson_03_slomo",
        sourceSection: "1.3.4",
        orderIndex: 1,
        titleNl: "Voornaamwoorden",
        titleSuraytLat: "Šmohe",
        titleSuraytSerto: "ܫܡܳܗܶܐ",
        summaryNl: "Korte uitleg",
        blocksJson: "[]",
      })
      .run();

    const lessonRepo = new LessonRepository(db as any);
    const studyRepo = new StudyContentRepository(db as any);

    expect(lessonRepo.getDialogueSentencesForLessons(["lesson_03b_voorstellen"])).toHaveLength(1);
    expect(studyRepo.getGrammarByLessonId("lesson_03b_voorstellen")).toHaveLength(1);
  });
});
