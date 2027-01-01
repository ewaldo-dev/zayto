import { eq } from "drizzle-orm";
import { LessonRepository, StudyContentRepository } from "../../../src/core/db/repositories";
import { examResults, lessons, lessonWords, srsCards, words } from "../../../src/db/schema";
import { hasStartedLesson } from "../../../src/engine/lessonStartModel";
import { SAMPLE_WORDS } from "../../fixtures/words.fixture";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";

type TestDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];

const [SHARED, OWN_A, OWN_B, OWN_C] = SAMPLE_WORDS;

function addLesson(db: TestDb, id: string, orderIndex: number, wordIds: string[], coursePart = 1) {
  db.insert(lessons)
    .values({
      id,
      slug: id,
      titleNl: id,
      titleSuraytLat: "shlomo",
      titleSuraytSerto: "ܫܠܳܡܐ",
      locationTheme: "Midyat",
      orderIndex,
      coursePart,
      descriptionNl: "Testles",
    })
    .run();
  wordIds.forEach((wordId, idx) =>
    db.insert(lessonWords).values({ lessonId: id, wordId, orderIndex: idx }).run()
  );
}

function learn(db: TestDb, itemId: string, overrides: Partial<typeof srsCards.$inferInsert> = {}) {
  db.insert(srsCards)
    .values({
      itemId,
      itemType: "word",
      status: "learning",
      repetitions: 1,
      nextReviewAt: 0,
      meaningQualified: 1,
      ...overrides,
    })
    .run();
}

async function setup() {
  const { db } = await createTestDrizzleDb();
  db.insert(words).values(SAMPLE_WORDS).run();
  const repo = new LessonRepository(db as never);
  const counts = (id: string, includeNonPath = false) => {
    const lesson = repo.getAllWithProgress({ includeNonPath }).find((l) => l.id === id)!;
    return { learned: lesson.learnedWords, known: lesson.knownFromEarlier };
  };
  const isStarted = (id: string) =>
    hasStartedLesson(repo.getAllWithProgress().find((l) => l.id === id)!);
  return { db, counts, isStarted };
}

describe("LessonRepository knownFromEarlier", () => {
  test("a shared word counts as known only in the later lesson", async () => {
    const { db, counts } = await setup();
    addLesson(db, "a", 1, [SHARED.id, OWN_A.id]);
    addLesson(db, "b", 2, [SHARED.id, OWN_B.id]);
    expect(counts("b")).toEqual({ learned: 0, known: 0 });

    learn(db, SHARED.id);
    expect(counts("a")).toEqual({ learned: 1, known: 0 });
    expect(counts("b")).toEqual({ learned: 1, known: 1 });

    learn(db, OWN_B.id);
    expect(counts("b")).toEqual({ learned: 2, known: 1 });
  });

  describe("after a passed phase exam", () => {
    const recordExam = (db: TestDb, examKey: string, passed: number) =>
      db.insert(examResults).values({ examKey, examType: "chapter", passed, attempts: 1 }).run();

    async function setupSkippedPhase() {
      const { db, counts, isStarted } = await setup();
      addLesson(db, "skipped", 1, [SHARED.id, OWN_A.id, OWN_C.id]);
      addLesson(db, "next", 5, [SHARED.id, OWN_A.id, OWN_B.id]);
      recordExam(db, "phase_1", 1);
      return { db, counts, isStarted };
    }

    test("words learned in the new chapter are not known from the skipped one", async () => {
      const { db, counts, isStarted } = await setupSkippedPhase();
      expect(isStarted("next")).toBe(false);
      learn(db, SHARED.id);
      learn(db, OWN_A.id);
      expect(counts("next")).toEqual({ learned: 2, known: 0 });
      expect(isStarted("next")).toBe(true);
    });

    test("a chapter tested without a pass is still skipped, so it teaches nothing", async () => {
      const { db, counts, isStarted } = await setupSkippedPhase();
      recordExam(db, "chapter_skipped", 0);
      learn(db, SHARED.id);
      expect(counts("next")).toEqual({ learned: 1, known: 0 });
      expect(isStarted("next")).toBe(true);
    });

    test.each([
      ["passed", (db: TestDb) => recordExam(db, "chapter_skipped", 1)],
      [
        "started again",
        (db: TestDb) => new StudyContentRepository(db as never).markChapterResumed("skipped"),
      ],
      ["started before the exam", (db: TestDb) => learn(db, OWN_C.id)],
    ])("a chapter that was %s does teach its words", async (_label, prepare) => {
      const { db, counts, isStarted } = await setupSkippedPhase();
      prepare(db);
      learn(db, SHARED.id);
      expect(counts("next")).toEqual({ learned: 1, known: 1 });
      expect(isStarted("next")).toBe(false);
    });
  });

  test("a lapse keeps the word known; an unproven meaning does not count", async () => {
    const { db, counts } = await setup();
    addLesson(db, "a", 1, [SHARED.id, OWN_A.id]);
    addLesson(db, "b", 2, [SHARED.id, OWN_A.id]);
    learn(db, SHARED.id, { repetitions: 3, lapses: 1, correctStreak: 0 });
    learn(db, OWN_A.id, { meaningQualified: 0 });
    expect(counts("b")).toEqual({ learned: 1, known: 1 });
  });

  test("a word removed from the curriculum is not known", async () => {
    const { db, counts } = await setup();
    addLesson(db, "a", 1, [SHARED.id]);
    addLesson(db, "b", 2, [SHARED.id, OWN_B.id]);
    learn(db, SHARED.id, { archivedAt: 1 });
    db.delete(lessonWords).where(eq(lessonWords.wordId, SHARED.id)).run();
    expect(counts("b")).toEqual({ learned: 0, known: 0 });
  });

  test("parked alphabet lessons are no earlier lesson", async () => {
    const { db, counts } = await setup();
    addLesson(db, "parked_low", 0, [SHARED.id], 0);
    addLesson(db, "a", 1, [SHARED.id]);
    addLesson(db, "parked", 98, [SHARED.id], 0);
    learn(db, SHARED.id);
    expect(counts("a", true)).toEqual({ learned: 1, known: 0 });
    expect(counts("a")).toEqual({ learned: 1, known: 0 });
  });

  test("without lesson_words every word belongs to one lesson", async () => {
    const { db, counts } = await setup();
    addLesson(db, "lesson_01", 1, []);
    learn(db, SHARED.id);
    expect(counts("lesson_01")).toEqual({ learned: 1, known: 0 });
  });
});
