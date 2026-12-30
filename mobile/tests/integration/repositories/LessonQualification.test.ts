import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import {
  AnalyticsRepository,
  LessonRepository,
  WordRepository,
} from "../../../src/core/db/repositories";
import {
  buildLessonSteps,
  buildReviewStepForCard,
  isDialogueLessonStep,
} from "../../../src/engine/lessonSession";
import {
  examResults,
  lessons,
  lessonWords,
  srsCards,
  srsReviewLogs,
  WordRow,
  words,
} from "../../../src/db/schema";

const BASE_LESSON = {
  id: "lesson_03_slomo",
  slug: "slomo",
  titleNl: "Hallo & bedankt",
  titleSuraytLat: "Šlomo",
  titleSuraytSerto: "ܫܠܳܡܐ",
  locationTheme: "Midyat",
  orderIndex: 1,
  coursePart: 2,
  sourceSection: "1.3",
  descriptionNl: "Begroetingen",
};

const SECOND_LESSON = {
  id: "lesson_09_later",
  slug: "later",
  titleNl: "Later hoofdstuk",
  titleSuraytLat: "Later",
  titleSuraytSerto: "ܫܠܳܡܐ",
  locationTheme: "Midyat",
  orderIndex: 9,
  coursePart: 2,
  sourceSection: "1.9",
  descriptionNl: "Hergebruik",
};

function makeWord(id: string, lessonId: string, lat: string, nl: string): WordRow {
  return {
    id,
    lessonId,
    sourceSection: "1.3",
    suraytLat: lat,
    suraytLatSearch: lat,
    suraytSerto: "ܥܘܳܕܐ",
    suraytSertoUnvocalized: "ܥܘܕܐ",
    rootRadicals: null,
    partOfSpeech: "noun",
    gender: null,
    pluralLat: null,
    pluralSerto: null,
    translationNl: nl,
    translationEn: nl,
    translationDe: "",
    audioUrl: `https://example.com/${id}.mp3`,
    audioAltUrl: null,
    audioVerified: 1,
    audioLocal: null,
    category: "alledaags",
    priorityTier: 1,
  };
}

describe("Word qualification and Option 1b SRS filtering", () => {
  test("write-only word from /dictionary/write stays unlearned in lesson, dictionary, and review queues", async () => {
    const { db } = await createTestDrizzleDb();
    db.insert(lessons).values([BASE_LESSON, SECOND_LESSON]).run();

    const cwodo = makeWord("w_u03_cwodo_e3acde", BASE_LESSON.id, "cwodo", "werk");
    const slomo = makeWord("w_u03_slomo_111111", BASE_LESSON.id, "šlomo", "hallo");
    const tawdi = makeWord("w_u03_tawdi_222222", BASE_LESSON.id, "tawdi", "bedankt");
    const bayto = makeWord("w_u03_bayto_333333", BASE_LESSON.id, "bayto", "huis");

    db.insert(words).values([cwodo, slomo, tawdi, bayto]).run();
    db.insert(lessonWords)
      .values([
        { lessonId: BASE_LESSON.id, wordId: cwodo.id, orderIndex: 1 },
        { lessonId: BASE_LESSON.id, wordId: slomo.id, orderIndex: 2 },
        { lessonId: BASE_LESSON.id, wordId: tawdi.id, orderIndex: 3 },
        { lessonId: BASE_LESSON.id, wordId: bayto.id, orderIndex: 4 },
        { lessonId: SECOND_LESSON.id, wordId: cwodo.id, orderIndex: 1 },
      ])
      .run();

    // User practiced cwodo in /dictionary/write only (grammar_roots, repetitions = 1)
    db.insert(srsCards)
      .values({
        itemId: cwodo.id,
        itemType: "word",
        status: "learning",
        repetitions: 1,
        totalReviews: 1,
        totalCorrect: 1,
        lapses: 0,
        nextReviewAt: 0,
        meaningQualified: 0,
      })
      .run();
    db.insert(srsReviewLogs)
      .values({
        itemId: cwodo.id,
        skillPillar: "grammar_roots",
        rating: 3,
        isCorrect: 1,
        responseTimeMs: 1800,
        reviewedAt: 1000,
      })
      .run();

    const lessonRepo = new LessonRepository(db as any);
    const analyticsRepo = new AnalyticsRepository(db as any);
    const wordRepo = new WordRepository(db as any);

    // Lesson progress must stay at 0% and never mark cwodo as refresher
    const progress = lessonRepo.getAllWithProgress().find((l) => l.id === BASE_LESSON.id);
    expect(progress?.learnedWords).toBe(0);
    expect(progress?.progressPercent).toBe(0);
    expect(progress?.chapterState).toBe("upcoming");

    const round = lessonRepo.getRoundData(BASE_LESSON.id, 4);
    expect(round?.learnedLessonWords).toBe(0);
    expect(round?.refresherWordIds).toEqual([]);
    expect(round?.batchWords.map((w) => w.id)).toContain(cwodo.id);

    // Cumulative known word keys for dialogue gate must exclude write-only cwodo
    expect(lessonRepo.getCumulativeKnownWordKeys()).not.toContain("cwodo");

    // Generated session must include an intro step for cwodo and never flag it as refresher
    const steps = buildLessonSteps(
      round!.batchWords,
      round!.distractorPool,
      [],
      { mode: "silent", states: {} },
      true,
      undefined,
      round!.refresherWordIds
    );
    expect(
      steps.some((s) => s.type === "intro" && !isDialogueLessonStep(s) && s.word.id === cwodo.id)
    ).toBe(true);
    expect(
      steps.some(
        (s) =>
          s.isRefresher &&
          s.type !== "dialogue_listen" &&
          s.type !== "sentence_build" &&
          s.word.id === cwodo.id
      )
    ).toBe(false);

    // Option 1b: SRS queues and due badge must exclude write-only words
    expect(analyticsRepo.getDueReviewQueue(10, 5000)).toEqual([]);
    expect(analyticsRepo.getLearnedPracticeQueue(10)).toEqual([]);
    expect(analyticsRepo.getStruggleReviewCards(10)).toEqual([]);
    const breakdown = analyticsRepo.getVocabularyBreakdown(5000);
    expect(breakdown.newCount).toBe(1);
    expect(breakdown.learningCount).toBe(0);
    expect(breakdown.dueNowCount).toBe(0);

    // Dictionary badge must stay "new"
    const dictEntry = wordRepo.getDictionaryCatalog().find((d) => d.word.id === cwodo.id);
    expect(dictEntry?.learningState).toBe("new");
  });

  test("failed vocabulary attempt plus passing word_write still stays unlearned", async () => {
    const { db } = await createTestDrizzleDb();
    db.insert(lessons).values([BASE_LESSON]).run();
    const w = makeWord("w_fail_vocab", BASE_LESSON.id, "cwodo", "werk");
    db.insert(words).values([w]).run();
    db.insert(lessonWords).values({ lessonId: BASE_LESSON.id, wordId: w.id, orderIndex: 1 }).run();

    db.insert(srsCards)
      .values({
        itemId: w.id,
        itemType: "word",
        status: "learning",
        repetitions: 1,
        totalReviews: 2,
        totalCorrect: 1,
        lapses: 1,
        nextReviewAt: 0,
        meaningQualified: 0,
      })
      .run();
    db.insert(srsReviewLogs)
      .values([
        {
          itemId: w.id,
          skillPillar: "vocabulary",
          rating: 1,
          isCorrect: 0,
          responseTimeMs: 2500,
          reviewedAt: 1000,
        },
        {
          itemId: w.id,
          skillPillar: "grammar_roots",
          rating: 3,
          isCorrect: 1,
          responseTimeMs: 1800,
          reviewedAt: 2000,
        },
      ])
      .run();

    const lessonRepo = new LessonRepository(db as any);
    const analyticsRepo = new AnalyticsRepository(db as any);

    expect(lessonRepo.getRoundData(BASE_LESSON.id, 4)?.learnedLessonWords).toBe(0);
    expect(lessonRepo.getRoundData(BASE_LESSON.id, 4)?.refresherWordIds).toEqual([]);
    expect(analyticsRepo.getStruggleReviewCards(10)).toEqual([]);
  });

  test("passing vocabulary qualifies word across lessons and unlocks queues, while lapse re-introduces it", async () => {
    const { db } = await createTestDrizzleDb();
    db.insert(lessons).values([BASE_LESSON, SECOND_LESSON]).run();
    const w = makeWord("w_shared", BASE_LESSON.id, "cwodo", "werk");
    db.insert(words).values([w]).run();
    db.insert(lessonWords)
      .values([
        { lessonId: BASE_LESSON.id, wordId: w.id, orderIndex: 1 },
        { lessonId: SECOND_LESSON.id, wordId: w.id, orderIndex: 1 },
      ])
      .run();

    db.insert(srsCards)
      .values({
        itemId: w.id,
        itemType: "word",
        status: "learning",
        repetitions: 1,
        totalReviews: 1,
        totalCorrect: 1,
        nextReviewAt: 0,
        meaningQualified: 1,
      })
      .run();
    db.insert(srsReviewLogs)
      .values({
        itemId: w.id,
        skillPillar: "vocabulary",
        rating: 3,
        isCorrect: 1,
        responseTimeMs: 1200,
        reviewedAt: 1000,
      })
      .run();

    const lessonRepo = new LessonRepository(db as any);
    const analyticsRepo = new AnalyticsRepository(db as any);

    expect(lessonRepo.getRoundData(BASE_LESSON.id, 4)?.learnedLessonWords).toBe(1);
    expect(lessonRepo.getRoundData(SECOND_LESSON.id, 4)?.learnedLessonWords).toBe(1);
    expect(lessonRepo.getCumulativeKnownWordKeys()).toContain("cwodo");
    expect(analyticsRepo.getDueReviewQueue(10, 5000).map((c) => c.word.id)).toEqual([w.id]);

    // After lapse (repetitions resets to 0), word must re-enter as unlearned
    db.update(srsCards).set({ repetitions: 0, lapses: 1 }).run();
    expect(lessonRepo.getRoundData(BASE_LESSON.id, 4)?.learnedLessonWords).toBe(0);
    expect(lessonRepo.getRoundData(BASE_LESSON.id, 4)?.refresherWordIds).toEqual([]);
  });

  test("legacy migrated card stays learned even after a subsequent grammar_roots write log", async () => {
    const { db } = await createTestDrizzleDb();
    db.insert(lessons).values([BASE_LESSON]).run();
    const w = makeWord("w_legacy", BASE_LESSON.id, "cwodo", "werk");
    db.insert(words).values([w]).run();
    db.insert(lessonWords).values({ lessonId: BASE_LESSON.id, wordId: w.id, orderIndex: 1 }).run();

    // Legacy card backfilled with meaningQualified = 1 and 0 logs
    db.insert(srsCards)
      .values({
        itemId: w.id,
        itemType: "word",
        status: "review",
        repetitions: 2,
        totalReviews: 2,
        totalCorrect: 2,
        nextReviewAt: 0,
        meaningQualified: 1,
      })
      .run();

    // Later the user practices writing only (grammar_roots)
    db.insert(srsReviewLogs)
      .values({
        itemId: w.id,
        skillPillar: "grammar_roots",
        rating: 3,
        isCorrect: 1,
        responseTimeMs: 1600,
        reviewedAt: 5000,
      })
      .run();

    const lessonRepo = new LessonRepository(db as any);
    const analyticsRepo = new AnalyticsRepository(db as any);
    const wordRepo = new WordRepository(db as any);

    expect(lessonRepo.getAllWithProgress().find((l) => l.id === BASE_LESSON.id)?.learnedWords).toBe(
      1
    );
    expect(lessonRepo.getRoundData(BASE_LESSON.id, 4)?.learnedLessonWords).toBe(1);
    expect(analyticsRepo.getDueReviewQueue(10, 10000).map((c) => c.word.id)).toEqual([w.id]);
    expect(wordRepo.getDictionaryCatalog().find((d) => d.word.id === w.id)?.learningState).toBe(
      "learning"
    );
  });

  test("buildReviewStepForCard forces surayt_to_nl when no meaning pillar has been passed yet", () => {
    const target = makeWord("w_target", BASE_LESSON.id, "cwodo", "werk");
    const pool = [
      target,
      makeWord("w_d1", BASE_LESSON.id, "šlomo", "hallo"),
      makeWord("w_d2", BASE_LESSON.id, "tawdi", "bedankt"),
      makeWord("w_d3", BASE_LESSON.id, "bayto", "huis"),
    ];

    const step = buildReviewStepForCard(
      {
        word: target,
        status: "learning",
        correctStreak: 1,
        intervalDays: 1,
        repetitions: 1,
        lapses: 0,
        avgResponseMs: 1500,
        passedPillars: ["grammar_roots"],
      },
      pool,
      1,
      false,
      false
    );

    expect(step.type).toBe("surayt_to_nl");
    expect(step.skillPillar).toBe("vocabulary");
  });

  test("dialogue_listen step omits placeholder word property", () => {
    const batch = [
      makeWord("w_1", BASE_LESSON.id, "šlomo", "hallo"),
      makeWord("w_2", BASE_LESSON.id, "tawdi", "bedankt"),
    ];
    const mkSent = (id: string, lat: string, nl: string) => ({
      id,
      lessonId: BASE_LESSON.id,
      sourceSection: "1.3.1",
      suraytLat: lat,
      suraytSerto: "ܫܠܳܡܐ",
      suraytSertoUnvocalized: "ܫܠܡܐ",
      translationNl: nl,
      translationEn: nl,
      translationDe: "",
      category: "dialogue",
      audioUrl: `https://example.com/${id}.mp3`,
      audioAltUrl: null,
      audioVerified: 1,
      audioLocal: null,
      wordTokensJson: JSON.stringify(lat.split(" ")),
      sentenceKind: "dialogue" as const,
      audioBytes: 12000,
      buildChunksJson: null,
      sourceOrder: 0,
    });
    const sents = [
      mkSent("s_1", "šlomo tawdi", "hallo bedankt"),
      mkSent("s_2", "šlomo bayto", "hallo huis"),
      mkSent("s_3", "tawdi bayto", "bedankt huis"),
      mkSent("s_4", "šlomo cwodo", "hallo werk"),
    ];
    const steps = buildLessonSteps(batch, batch, sents, { mode: "silent", states: {} }, true);
    const dialogueStep = steps.find(isDialogueLessonStep);
    expect(dialogueStep).toBeDefined();
    expect("word" in dialogueStep!).toBe(false);
    expect(dialogueStep?.sentence.id).toBeTruthy();
  });

  test("a word whose last answer was wrong no longer unlocks dialogues of later lessons", async () => {
    const { db } = await createTestDrizzleDb();
    db.insert(lessons).values([BASE_LESSON, SECOND_LESSON]).run();
    const known = makeWord("w_known", BASE_LESSON.id, "šlomo", "hallo");
    const lapsed = makeWord("w_lapsed", BASE_LESSON.id, "tawdi", "bedankt");
    const missedToday = makeWord("w_missed", BASE_LESSON.id, "bayto", "huis");
    db.insert(words).values([known, lapsed, missedToday]).run();
    db.insert(lessonWords)
      .values([known, lapsed, missedToday].map((w) => ({ lessonId: BASE_LESSON.id, wordId: w.id })))
      .run();
    const card = { repetitions: 4, meaningQualified: 1, nextReviewAt: 0, lapses: 1 };
    db.insert(srsCards)
      .values([
        { ...card, itemId: known.id, status: "review", correctStreak: 1 },
        { ...card, itemId: lapsed.id, status: "learning", correctStreak: 0 },
        { ...card, itemId: missedToday.id, status: "review", correctStreak: 0, lapses: 0 },
      ])
      .run();
    const keys = new LessonRepository(db as any).getCumulativeKnownWordKeys(
      [],
      SECOND_LESSON.orderIndex,
      SECOND_LESSON.id
    );
    expect(keys).toContain("slomo");
    expect(keys).not.toContain("tawdi");
    expect(keys).not.toContain("bayto");
  });

  test("chapter keeps needs_remediation state when an exam word lapses to repetitions = 0", async () => {
    const { db } = await createTestDrizzleDb();
    db.insert(lessons).values([BASE_LESSON]).run();
    const w1 = makeWord("w_exam_1", BASE_LESSON.id, "šlomo", "hallo");
    const w2 = makeWord("w_exam_2", BASE_LESSON.id, "tawdi", "bedankt");
    db.insert(words).values([w1, w2]).run();
    db.insert(lessonWords)
      .values([
        { lessonId: BASE_LESSON.id, wordId: w1.id, orderIndex: 1 },
        { lessonId: BASE_LESSON.id, wordId: w2.id, orderIndex: 2 },
      ])
      .run();

    // w1 stays learned, w2 lapsed during exam (repetitions = 0, lapses = 1)
    db.insert(srsCards)
      .values([
        {
          itemId: w1.id,
          itemType: "word",
          status: "learning",
          repetitions: 1,
          totalReviews: 1,
          totalCorrect: 1,
          nextReviewAt: 0,
          meaningQualified: 1,
        },
        {
          itemId: w2.id,
          itemType: "word",
          status: "learning",
          repetitions: 0,
          lapses: 1,
          totalReviews: 2,
          totalCorrect: 1,
          nextReviewAt: 0,
          meaningQualified: 1,
        },
      ])
      .run();

    db.insert(examResults)
      .values({
        examKey: `chapter_${BASE_LESSON.id}`,
        examType: "chapter",
        passed: 0,
        bestScore: 67,
        attempts: 1,
        needsRemediation: 1,
        remediationWordIdsJson: JSON.stringify([w2.id]),
        passedAt: null,
      })
      .run();

    const lessonRepo = new LessonRepository(db as any);
    const chapter = lessonRepo.getAllWithProgress().find((l) => l.id === BASE_LESSON.id);
    expect(chapter?.learnedWords).toBe(1);
    expect(chapter?.totalWords).toBe(2);
    expect(chapter?.hasAttemptedExam).toBe(true);
    expect(chapter?.chapterState).toBe("needs_remediation");

    // Once remediation clears, prior exam attempt keeps chapter in ready_for_exam (not in_progress)
    db.update(examResults).set({ needsRemediation: 0 }).run();
    const afterRemediation = lessonRepo.getAllWithProgress().find((l) => l.id === BASE_LESSON.id);
    expect(afterRemediation?.learnedWords).toBe(1);
    expect(afterRemediation?.hasAttemptedExam).toBe(true);
    expect(afterRemediation?.chapterState).toBe("ready_for_exam");
  });
});
