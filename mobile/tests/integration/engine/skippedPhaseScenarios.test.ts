import { asc } from "drizzle-orm";
import { setupTrackerDb as setupDb } from "../../setup/trackerHarness";
import { seedSampleAlphabet, seedSampleCurriculum } from "../repositories/devSeedTestHelpers";
import {
  analyticsRepository,
  examRepository,
  ProgressBackupRepository,
  speakingProgressRepository,
} from "../../../src/core/db/repositories";
import { srsCards } from "../../../src/db/schema";
import {
  computeProfileFingerprint,
  resolveDevExperienceConfig,
} from "../../../src/dev/devConfigResolver";
import type { DevStartupConfig } from "../../../src/dev/devPresets";
import { DevSeedRepository } from "../../../src/dev/DevSeedRepository";
import { markChapterResumedIfSkipped } from "../../../src/engine/chapterResume";
import { readLearningProgress } from "../../../src/engine/learningProgressReader";
import { persistExamAnswers } from "../../../src/features/exam/model/examAnswerPersister";

jest.mock("../../../src/db/client", () => ({
  getDb: jest.fn(),
}));

const DAY_MS = 86_400_000;

async function seed(config: Omit<DevStartupConfig, "enabled">) {
  const db = await setupDb();
  seedSampleCurriculum(db);
  seedSampleAlphabet(db);
  const profile = resolveDevExperienceConfig({ enabled: true, ...config }, {});
  new DevSeedRepository(db as never).applyProfile(profile, computeProfileFingerprint(profile));
  return db;
}

type TestDb = Awaited<ReturnType<typeof seed>>;

function readCards(db: TestDb) {
  return db.select().from(srsCards).orderBy(asc(srsCards.itemId)).all();
}

function readStatuses() {
  return readLearningProgress()
    .phases.flatMap((phase) => phase.lessons)
    .map((lesson) => lesson.displayStatus);
}

async function finishPhaseExam(passed: boolean) {
  const questions = Array.from({ length: 20 }, (_, idx) => ({
    id: `q${idx}`,
    type: "audio_only",
    pillar: "listening",
    word: { id: `lesson_0${1 + (idx % 4)}_w${1 + Math.floor(idx / 5)}` },
  }));
  const answers = questions.map((q) => ({
    questionId: q.id,
    isCorrect: passed,
    responseTimeMs: 1000,
  }));
  await persistExamAnswers("phase", questions as never, answers as never);
  examRepository.recordOutcome({
    examKey: "phase_1",
    examType: "phase",
    passed,
    level: "normal",
    scorePct: passed ? 85 : 30,
    missedWordIds: ["lesson_03_w1"],
  });
}

describe("skipping a phase, end to end on a seeded profile", () => {
  test("an update over an open phase exam skips nothing and keeps the exam first", async () => {
    await seed({
      preset: "phase_2_done",
      completedThroughChapter: 4,
      passedPhaseExams: [],
    });
    // The row as the version before ZAY-102 stored it.
    examRepository.saveActiveSession({
      examKey: "phase_1",
      examType: "phase",
      questionsJson: "[]",
      answersJson: "[]",
      currentIndex: 0,
      leaveWarnings: 0,
      startedAt: Date.now(),
      timeLimitSec: 420,
      status: "in_progress",
      examLevel: "normal",
    });

    const progress = readLearningProgress();
    expect(progress.primaryAction?.kind).toBe("resume_exam");
    expect(progress.phases.every((phase) => phase.skippedChapters === 0)).toBe(true);
    expect(readStatuses().slice(0, 4)).toEqual(["passed", "passed", "passed", "passed"]);
  });

  test("phase_exam_early: passing halfway skips the rest and leaves every card alone", async () => {
    const db = await seed({ preset: "phase_exam_early" });
    expect(readLearningProgress().phases[0].isPhaseExamEarly).toBe(true);
    expect(readStatuses().slice(0, 4)).toEqual(["passed", "in_progress", "locked", "locked"]);

    const cardsBefore = readCards(db);
    await finishPhaseExam(true);

    expect(readStatuses().slice(0, 5)).toEqual([
      "passed",
      "skipped",
      "skipped",
      "skipped",
      "available",
    ]);
    expect(readLearningProgress().activeLessonId).toBe("lesson_05");
    expect(readCards(db)).toEqual(cardsBefore);
  });

  test("phase_exam_early: failing changes neither chapters nor cards", async () => {
    const db = await seed({ preset: "phase_exam_early" });
    const statusesBefore = readStatuses();
    const cardsBefore = readCards(db);
    await finishPhaseExam(false);

    expect(readStatuses()).toEqual(statusesBefore);
    expect(readCards(db)).toEqual(cardsBefore);
    expect(readLearningProgress().openPhaseExam).toMatchObject({
      examKey: "phase_1",
      needsRemediation: true,
    });
  });

  test("phase_skipped: a new backup restores the place, skipped and resumed chapters", async () => {
    const db = await seed({ preset: "phase_skipped" });
    markChapterResumedIfSkipped("lesson_03");
    const before = readStatuses();
    expect(before.slice(0, 4)).toEqual(["passed", "skipped", "in_progress", "skipped"]);

    const backup = new ProgressBackupRepository(db as never);
    const snapshot = JSON.parse(JSON.stringify(backup.exportProgressSnapshot()));
    backup.resetAllUserProgress();
    backup.restoreProgressSnapshot(snapshot);

    expect(readStatuses()).toEqual(before);
    expect(readLearningProgress().activeLessonId).toBe("lesson_05");
  });

  test("a backup from before this version restores without skipped chapters", async () => {
    const db = await seed({ preset: "phase_1_done" });
    const backup = new ProgressBackupRepository(db as never);
    const snapshot = JSON.parse(JSON.stringify(backup.exportProgressSnapshot()));
    backup.resetAllUserProgress();
    backup.restoreProgressSnapshot(snapshot);

    const progress = readLearningProgress();
    expect(progress.phases[0]).toMatchObject({ passedChapters: 4, skippedChapters: 0 });
    expect(progress.activeLessonId).toBe("lesson_05");
  });

  test("reviews and speaking practice ignore the place in the course", async () => {
    const db = await seed({ preset: "phase_skipped" });
    const learnedInSkipped = readCards(db)
      .filter((card) => card.itemId.startsWith("lesson_02_") && card.repetitions > 0)
      .map((card) => card.itemId);
    expect(learnedInSkipped.length).toBeGreaterThan(0);

    const due = analyticsRepository.getDueReviewQueue(50, Date.now() + 400 * DAY_MS);
    const early = analyticsRepository.getLearnedPracticeQueue(50);
    for (const queue of [due, early]) {
      expect(queue.map((card) => card.word.id)).toEqual(expect.arrayContaining(learnedInSkipped));
    }

    speakingProgressRepository.markDeferred(learnedInSkipped[0], "word");
    expect(speakingProgressRepository.getCatchUpIds(["word"], 6)).toContain(learnedInSkipped[0]);
  });
});
