import { eq } from "drizzle-orm";
import { setupTrackerDb as setupDb } from "../../setup/trackerHarness";
import { seedSampleAlphabet, seedSampleCurriculum } from "../repositories/devSeedTestHelpers";
import {
  isWordLearnedForCurriculum,
  lessonRepository,
  missedWordsRepository,
  skippedCheckRepository,
} from "../../../src/core/db/repositories";
import { srsCards, srsReviewLogs } from "../../../src/db/schema";
import {
  computeProfileFingerprint,
  resolveDevExperienceConfig,
} from "../../../src/dev/devConfigResolver";
import { DevSeedRepository } from "../../../src/dev/DevSeedRepository";
import {
  countLessonWords,
  findSkippedLessonIds,
} from "../../../src/core/db/repositories/lessonProgressCounts";
import { MISSED_WORDS_RECOVERED_META_KEY } from "../../../src/core/db/repositories/MissedWordsRepository";
import { appMeta } from "../../../src/db/schema";
import type { WordLessonStep } from "../../../src/engine/lessonSession";
import {
  buildRetryLessonStep,
  persistLessonStepAttempt,
} from "../../../src/features/lesson/model/lessonAnswerPersister";
import { loadSkippedCheckSteps } from "../../../src/features/lesson/model/skippedCheckSteps";

jest.mock("../../../src/db/client", () => ({
  getDb: jest.fn(),
}));

const DAY_MS = 86_400_000;

async function seed() {
  const db = await setupDb();
  seedSampleCurriculum(db);
  seedSampleAlphabet(db);
  const profile = resolveDevExperienceConfig({ enabled: true, preset: "phase_skipped" }, {});
  new DevSeedRepository(db as never).applyProfile(profile, computeProfileFingerprint(profile));
  return db;
}

type TestDb = Awaited<ReturnType<typeof seed>>;

const answer = (step: WordLessonStep, isCorrect: boolean) =>
  persistLessonStepAttempt({
    step,
    isCorrect,
    responseTimeMs: 1200,
    d1OutcomesBySentence: {},
  });

const readCard = (db: TestDb, wordId: string) =>
  db.select().from(srsCards).where(eq(srsCards.itemId, wordId)).get();

const readLogs = (db: TestDb, wordId: string) =>
  db.select().from(srsReviewLogs).where(eq(srsReviewLogs.itemId, wordId)).all();

const isLearned = (db: TestDb, wordId: string) => {
  const card = readCard(db, wordId);
  return isWordLearnedForCurriculum(card?.repetitions, card?.meaningQualified);
};

const nextDaySteps = () => loadSkippedCheckSteps("lesson_05", [], Date.now() + DAY_MS);

const chapterCounts = () =>
  lessonRepository
    .getAllWithProgress()
    .map(({ id, totalWords, learnedWords }) => ({ id, totalWords, learnedWords }));

describe("checking skipped words in ordinary lessons", () => {
  test("learns a word only after correct answers on two days", async () => {
    const db = await seed();
    const [first] = loadSkippedCheckSteps("lesson_05", []);
    const wordId = first.word.id;
    const cardBefore = readCard(db, wordId);

    expect(await answer(first, true)).toBe(0);
    expect(readCard(db, wordId)).toEqual(cardBefore);
    expect(readLogs(db, wordId)).toEqual([]);
    expect(isLearned(db, wordId)).toBe(false);

    const [again] = nextDaySteps();
    expect(again.word.id).toBe(wordId);
    expect(await answer(again, true)).toBeGreaterThan(0);
    expect(isLearned(db, wordId)).toBe(true);
    expect(readLogs(db, wordId)).toHaveLength(1);
    expect(skippedCheckRepository.readState().pending).toEqual({});
  });

  test("books a mistake at once and never adds a skipped-word check to today's mistakes", async () => {
    const db = await seed();
    const [step] = loadSkippedCheckSteps("lesson_05", []);
    const wordId = step.word.id;

    // Immediately after missing the check (e.g. if the learner exits before the retry),
    // it must already stay out of missedWordsRepository without touching missed_words_recovered.
    await answer(step, false);
    expect(readCard(db, wordId)?.lapses).toBe(1);
    expect(missedWordsRepository.getMissedTodayIds()).not.toContain(wordId);
    expect(
      db.select().from(appMeta).where(eq(appMeta.key, MISSED_WORDS_RECOVERED_META_KEY)).get()
    ).toBeUndefined();

    const retry = buildRetryLessonStep(step, [step.word]) as WordLessonStep;
    expect(retry.options).toHaveLength(step.options.length);

    // Even a missed retry must not leak the word into today's mistakes.
    await answer(retry, false);
    expect(missedWordsRepository.getMissedTodayIds()).not.toContain(wordId);

    await answer(retry, true);
    expect(isLearned(db, wordId)).toBe(true);
    expect(readCard(db, wordId)?.nextReviewAt).toBeLessThanOrEqual(Date.now() + 2 * DAY_MS);
    expect(missedWordsRepository.getMissedTodayIds()).not.toContain(wordId);
    expect(nextDaySteps().map((s) => s.word.id)).not.toContain(wordId);
  });

  test("leaves the progress per chapter alone", async () => {
    await seed();
    const before = chapterCounts();
    const [first] = loadSkippedCheckSteps("lesson_05", []);
    await answer(first, true);
    const [again] = nextDaySteps();
    await answer(again, true);

    const skippedId = again.check!.lessonId;
    const others = (counts: ReturnType<typeof chapterCounts>) =>
      counts.filter((lesson) => lesson.id !== skippedId);
    expect(others(chapterCounts())).toEqual(others(before));
  });
});

describe("countLessonWords with a checked word", () => {
  const lessons = ["lesson_02", "lesson_07"].map((id, idx) => ({ id, orderIndex: 2 + idx * 5, coursePart: 1 }));
  const row = (lessonId: string, wordId: string, learned = 0) => ({
    lessonId,
    wordId,
    repetitions: learned,
    meaningQualified: learned,
  });
  const rows = [
    row("lesson_02", "checked", 1),
    row("lesson_02", "shared", 1),
    row("lesson_07", "shared", 1),
  ];

  test("does not read a checked word as proof that the chapter was started", () => {
    const count = (checked: Set<string>) =>
      countLessonWords(rows, lessons as never, new Map(), new Set(["lesson_02"]), checked).get(
        "lesson_07"
      )?.knownFromEarlier;

    expect(count(new Set())).toBe(1);
    expect(count(new Set(["checked"]))).toBe(0);
  });

  test("treats a chapter with a failed exam before an early phase exam as skipped", () => {
    const phaseLessons = [
      { id: "lesson_01", orderIndex: 1, coursePart: 1 },
      { id: "lesson_02", orderIndex: 2, coursePart: 1 },
    ];
    const exams = new Map([
      ["phase_1", { passed: 1 }],
      ["chapter_lesson_01", { passed: 1 }],
      ["chapter_lesson_02", { passed: 0 }],
    ]);

    const skipped = findSkippedLessonIds(phaseLessons as never, exams, new Set());
    expect(skipped.has("lesson_01")).toBe(false);
    expect(skipped.has("lesson_02")).toBe(true);
  });
});
