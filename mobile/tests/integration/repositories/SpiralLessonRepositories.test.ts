import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import {
  ExamRepository,
  LessonRepository,
  StudyContentRepository,
  WordRepository,
} from "../../../src/core/db/repositories";
import { resolveLearningProgress } from "../../../src/engine/learningProgress";
import { resolveLessonCompletionState } from "../../../src/features/lesson/model/lessonCompletionModel";
import {
  grammarSections,
  lessons,
  lessonWords,
  sentences,
  srsCards,
  words,
} from "../../../src/db/schema";

function makeLearnedCard(itemId: string) {
  return {
    itemId,
    itemType: "word" as const,
    status: "learning" as const,
    repetitions: 1,
    meaningQualified: 1,
    nextReviewAt: 0,
  };
}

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

    db.insert(srsCards).values(["w_early", "w_future"].map(makeLearnedCard)).run();

    const wordRepo = new WordRepository(db as any);
    const spiralForChapter2 = wordRepo.getSpiralReviewWords(2, 10);
    expect(spiralForChapter2.map((w) => w.id)).toEqual(["w_early"]);
  });

  test("getSpiralReviewWords excludes only words also linked to the current lesson", async () => {
    const { db } = await createTestDrizzleDb();

    const makeLessonRow = (id: string, orderIndex: number, coursePart = 1) => ({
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
    });
    db.insert(lessons)
      .values([
        makeLessonRow("lesson_prev", 1),
        makeLessonRow("lesson_current", 3),
        makeLessonRow("lesson_future", 5),
        makeLessonRow("lesson_parked", 98, 0),
      ])
      .run();

    const makeWordRow = (id: string, lessonId: string) => ({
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
      category: "alledaags",
    });
    db.insert(words)
      .values([
        makeWordRow("w_prev", "lesson_prev"),
        makeWordRow("w_shared_current", "lesson_prev"),
        makeWordRow("w_recur_future", "lesson_prev"),
        makeWordRow("w_recur_parked", "lesson_prev"),
        makeWordRow("w_current_only", "lesson_current"),
        makeWordRow("w_parked_only", "lesson_parked"),
      ])
      .run();
    db.insert(lessonWords)
      .values([
        { lessonId: "lesson_prev", wordId: "w_prev", orderIndex: 1 },
        { lessonId: "lesson_prev", wordId: "w_shared_current", orderIndex: 2 },
        { lessonId: "lesson_current", wordId: "w_shared_current", orderIndex: 1 },
        { lessonId: "lesson_prev", wordId: "w_recur_future", orderIndex: 3 },
        { lessonId: "lesson_future", wordId: "w_recur_future", orderIndex: 1 },
        { lessonId: "lesson_prev", wordId: "w_recur_parked", orderIndex: 4 },
        { lessonId: "lesson_parked", wordId: "w_recur_parked", orderIndex: 1 },
        { lessonId: "lesson_current", wordId: "w_current_only", orderIndex: 2 },
        { lessonId: "lesson_parked", wordId: "w_parked_only", orderIndex: 2 },
      ])
      .run();

    db.insert(srsCards)
      .values(
        ["w_prev", "w_shared_current", "w_recur_future", "w_recur_parked"].map(makeLearnedCard)
      )
      .run();

    const wordRepo = new WordRepository(db as any);
    const ids = wordRepo
      .getSpiralReviewWords(3, 10)
      .map((w) => w.id)
      .sort();
    expect(ids).toEqual(["w_prev", "w_recur_future", "w_recur_parked"]);
  });

  test("getSpiralReviewWords prioritizes tier and recent earlier lessons over alphabetical ids at zero lapses", async () => {
    const { db } = await createTestDrizzleDb();

    const makeLessonRow = (id: string, orderIndex: number) => ({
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
    });
    db.insert(lessons)
      .values([makeLessonRow("lesson_old", 1), makeLessonRow("lesson_recent", 2)])
      .run();

    const makeWordRow = (id: string, lessonId: string, priorityTier: number) => ({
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
      category: "alledaags",
      priorityTier,
    });
    db.insert(words)
      .values([
        makeWordRow("w_alpha", "lesson_old", 2),
        makeWordRow("w_beta", "lesson_recent", 2),
        makeWordRow("w_zulu_core", "lesson_old", 1),
      ])
      .run();
    db.insert(lessonWords)
      .values([
        { lessonId: "lesson_old", wordId: "w_alpha", orderIndex: 1 },
        { lessonId: "lesson_recent", wordId: "w_beta", orderIndex: 1 },
        { lessonId: "lesson_old", wordId: "w_zulu_core", orderIndex: 2 },
      ])
      .run();

    db.insert(srsCards).values(["w_alpha", "w_beta", "w_zulu_core"].map(makeLearnedCard)).run();

    db.insert(words)
      .values(makeWordRow("w_never_learned", "lesson_recent", 1))
      .run();
    db.insert(lessonWords)
      .values({ lessonId: "lesson_recent", wordId: "w_never_learned", orderIndex: 2 })
      .run();

    const wordRepo = new WordRepository(db as any);
    expect(wordRepo.getSpiralReviewWords(4, 5).map((w) => w.id)).toEqual([
      "w_zulu_core",
      "w_beta",
      "w_alpha",
    ]);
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

  test("getRoundData keeps 4-word rounds and pads leftover slots with weakest learned refreshers", async () => {
    const { db } = await createTestDrizzleDb();

    db.insert(lessons)
      .values({
        id: "lesson_dyn",
        slug: "dyn",
        titleNl: "Opfrisles",
        titleSuraytLat: "Hërgo",
        titleSuraytSerto: "ܗܷܪܓܐ",
        locationTheme: "Midyat",
        orderIndex: 1,
        coursePart: 1,
        sourceSection: "1.3",
        descriptionNl: "Test",
      })
      .run();

    const seedWords = [1, 2, 3, 4, 5, 6].map((n) => ({
      id: `w_dyn_${n}`,
      lessonId: "lesson_dyn",
      suraytLat: `word_${n}`,
      suraytLatSearch: `word_${n}`,
      suraytSerto: "ܫܠܳܡܐ",
      suraytSertoUnvocalized: "ܫܠܡܐ",
      partOfSpeech: "noun",
      translationNl: `woord ${n}`,
      translationEn: `word ${n}`,
      translationDe: "",
      category: "alledaags",
      priorityTier: 1,
    }));

    db.insert(words).values(seedWords).run();
    db.insert(lessonWords)
      .values(
        seedWords.map((w, idx) => ({
          lessonId: "lesson_dyn",
          wordId: w.id,
          orderIndex: idx + 1,
        }))
      )
      .run();

    const lessonRepo = new LessonRepository(db as any);

    // 6 unlearned words -> Round 1 takes 4 new words with zero refreshers
    const r1 = lessonRepo.getRoundData("lesson_dyn", 4);
    expect(r1?.batchWords.map((w) => w.id)).toEqual(["w_dyn_1", "w_dyn_2", "w_dyn_3", "w_dyn_4"]);
    expect(r1?.refresherWordIds).toEqual([]);
    expect(r1?.roundNumber).toBe(1);
    expect(r1?.totalRounds).toBe(2);

    // Mark first 4 words learned with varying weakness -> 2 unlearned left
    db.insert(srsCards)
      .values([
        {
          itemId: "w_dyn_1",
          itemType: "word",
          status: "review",
          repetitions: 5,
          lapses: 0,
          avgResponseMs: 900,
          nextReviewAt: 0,
          meaningQualified: 1,
        },
        {
          itemId: "w_dyn_2",
          itemType: "word",
          status: "learning",
          repetitions: 1,
          lapses: 2,
          avgResponseMs: 4200,
          nextReviewAt: 0,
          meaningQualified: 1,
        },
        {
          itemId: "w_dyn_3",
          itemType: "word",
          status: "review",
          repetitions: 3,
          lapses: 1,
          avgResponseMs: 3100,
          nextReviewAt: 0,
          meaningQualified: 1,
        },
        {
          itemId: "w_dyn_4",
          itemType: "word",
          status: "review",
          repetitions: 2,
          lapses: 0,
          avgResponseMs: 2500,
          nextReviewAt: 0,
          meaningQualified: 1,
        },
      ])
      .run();

    // Round 2 -> 2 new (w_dyn_5, w_dyn_6) + 2 weakest learned (w_dyn_2 learning, w_dyn_3 lapse)
    const r2 = lessonRepo.getRoundData("lesson_dyn", 4);
    expect(r2?.batchWords.map((w) => w.id)).toEqual(["w_dyn_5", "w_dyn_6", "w_dyn_2", "w_dyn_3"]);
    expect(r2?.refresherWordIds).toEqual(["w_dyn_2", "w_dyn_3"]);
    expect(r2?.roundNumber).toBe(2);
    expect(r2?.totalRounds).toBe(2);

    // Mark remaining 2 words learned -> 0 unlearned -> 4 weakest learned as pure refresher round
    db.insert(srsCards)
      .values([
        {
          itemId: "w_dyn_5",
          itemType: "word",
          status: "review",
          repetitions: 4,
          lapses: 0,
          avgResponseMs: 800,
          nextReviewAt: 0,
          meaningQualified: 1,
        },
        {
          itemId: "w_dyn_6",
          itemType: "word",
          status: "review",
          repetitions: 2,
          lapses: 0,
          avgResponseMs: 1200,
          nextReviewAt: 0,
          meaningQualified: 1,
        },
      ])
      .run();

    const r0 = lessonRepo.getRoundData("lesson_dyn", 4);
    expect(r0?.batchWords.map((w) => w.id)).toEqual(["w_dyn_2", "w_dyn_3", "w_dyn_4", "w_dyn_6"]);
    expect(r0?.refresherWordIds).toEqual(["w_dyn_2", "w_dyn_3", "w_dyn_4", "w_dyn_6"]);
  });

  test("live chapter progress transitions post-round CTA from next_round to exam, remediation, and passed", async () => {
    const { db } = await createTestDrizzleDb();

    db.insert(lessons)
      .values({
        id: "lesson_03_slomo",
        slug: "slomo",
        titleNl: "Hallo & bedankt",
        titleSuraytLat: "Šlomo",
        titleSuraytSerto: "ܫܠܳܡܐ",
        locationTheme: "Midyat",
        orderIndex: 1,
        coursePart: 1,
        sourceSection: "1.3",
        descriptionNl: "Basis",
      })
      .run();

    const seedWords = [1, 2].map((n) => ({
      id: `w_fin_${n}`,
      lessonId: "lesson_03_slomo",
      suraytLat: `word_${n}`,
      suraytLatSearch: `word_${n}`,
      suraytSerto: "ܫܠܳܡܐ",
      suraytSertoUnvocalized: "ܫܠܡܐ",
      partOfSpeech: "noun",
      translationNl: `woord ${n}`,
      translationEn: `word ${n}`,
      translationDe: "",
      category: "alledaags",
      priorityTier: 1,
    }));

    db.insert(words).values(seedWords).run();
    db.insert(lessonWords)
      .values(
        seedWords.map((w, idx) => ({
          lessonId: "lesson_03_slomo",
          wordId: w.id,
          orderIndex: idx + 1,
        }))
      )
      .run();

    const lessonRepo = new LessonRepository(db as any);
    const examRepo = new ExamRepository(db as any);

    const readAction = () => {
      const allLessons = lessonRepo.getAllWithProgress();
      const results = examRepo.getAllResults();
      const sessions = examRepo.getActiveSessionSummaries();
      const progress = resolveLearningProgress(allLessons, results, sessions);
      const lesson = allLessons.find((l) => l.id === "lesson_03_slomo")!;
      return resolveLessonCompletionState({
        mode: "normal",
        snapshot: {
          lessonId: lesson.id,
          lessonTitleNl: lesson.titleNl,
          roundNumber: 1,
          totalRounds: 1,
          totalWords: lesson.totalWords,
          learnedWords: lesson.learnedWords,
          examPassed: lesson.examPassed,
          needsRemediation: lesson.needsRemediation,
          isLocked: Boolean(progress.chapterLocks[lesson.id]?.isLocked),
          lockMessageNl: progress.chapterLocks[lesson.id]?.messageNl ?? null,
          activeExamSession: null,
        },
      }).primaryAction.kind;
    };

    // 1/2 learned -> next_round
    db.insert(srsCards)
      .values({
        itemId: "w_fin_1",
        itemType: "word",
        status: "learning",
        repetitions: 1,
        nextReviewAt: 0,
        meaningQualified: 1,
      })
      .run();
    expect(readAction()).toBe("next_round");

    // 2/2 learned -> start_exam
    db.insert(srsCards)
      .values({
        itemId: "w_fin_2",
        itemType: "word",
        status: "learning",
        repetitions: 1,
        nextReviewAt: 0,
        meaningQualified: 1,
      })
      .run();
    expect(readAction()).toBe("start_exam");

    // Exam failed -> start_remediation
    examRepo.recordOutcome({
      examKey: "chapter_lesson_03_slomo",
      examType: "chapter",
      passed: false,
      level: "normal",
      scorePct: 60,
      missedWordIds: ["w_fin_1"],
    });
    expect(readAction()).toBe("start_remediation");

    // Exam passed -> go_to_learn_path
    examRepo.recordOutcome({
      examKey: "chapter_lesson_03_slomo",
      examType: "chapter",
      passed: true,
      level: "normal",
      scorePct: 92,
      missedWordIds: [],
    });
    expect(readAction()).toBe("go_to_learn_path");
  });
});
