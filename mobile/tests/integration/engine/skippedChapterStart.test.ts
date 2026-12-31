import { seedCourseLessons } from "../../setup/courseSeed";
import { setupTrackerDb as setupDb } from "../../setup/trackerHarness";
import {
  examRepository,
  lessonRepository,
  ProgressBackupRepository,
  studyContentRepository,
} from "../../../src/core/db/repositories";
import { studyMilestones } from "../../../src/db/schema";
import { markChapterResumedIfSkipped } from "../../../src/engine/chapterResume";
import { readLearningProgress } from "../../../src/engine/learningProgressReader";
import { recordExerciseAttempt } from "../../../src/engine/tracker";
import { loadLessonRoundForMode } from "../../../src/features/lesson/model/lessonRoundLoader";

jest.mock("../../../src/db/client", () => ({
  getDb: jest.fn(),
}));

async function setupCourse() {
  const db = await setupDb();
  seedCourseLessons(db, [1, 2, 3, 4, 5], 6);
  return db;
}

function recordExam(examKey: string, passed: boolean, missedWordIds: string[] = []) {
  examRepository.recordOutcome({
    examKey,
    examType: examKey.startsWith("phase_") ? "phase" : "chapter",
    passed,
    level: "normal",
    scorePct: passed ? 85 : 40,
    missedWordIds,
  });
}

function statusOf(lessonId: string) {
  return readLearningProgress()
    .phases.flatMap((phase) => phase.lessons)
    .find((lesson) => lesson.id === lessonId)?.displayStatus;
}

describe("starting a skipped chapter", () => {
  test("only a chapter that is skipped right now becomes in progress, and only once", async () => {
    const db = await setupCourse();
    markChapterResumedIfSkipped("lesson_2");
    expect(db.select().from(studyMilestones).all()).toEqual([]);

    recordExam("chapter_lesson_1", true);
    recordExam("phase_1", true);
    expect(statusOf("lesson_2")).toBe("skipped");

    markChapterResumedIfSkipped("lesson_1");
    markChapterResumedIfSkipped("lesson_2");
    markChapterResumedIfSkipped("lesson_2");

    expect(db.select().from(studyMilestones).all()).toEqual([
      expect.objectContaining({ key: "chapter_resumed_lesson_2" }),
    ]);
    expect(statusOf("lesson_1")).toBe("passed");
    expect(statusOf("lesson_2")).toBe("in_progress");
    expect(statusOf("lesson_3")).toBe("skipped");
  });

  test("a failed and then a passed chapter exam show their own status", async () => {
    await setupCourse();
    recordExam("phase_1", true);
    markChapterResumedIfSkipped("lesson_2");

    recordExam("chapter_lesson_2", false, ["w_2_1"]);
    expect(statusOf("lesson_2")).toBe("needs_remediation");
    recordExam("chapter_lesson_2", true);
    expect(statusOf("lesson_2")).toBe("passed");
  });

  test("the check never reads the progress of the whole course", async () => {
    await setupCourse();
    const readAll = jest.spyOn(lessonRepository, "getAllWithProgress");
    markChapterResumedIfSkipped("lesson_2");
    expect(readAll).not.toHaveBeenCalled();
    readAll.mockRestore();
  });

  test("a storage failure never reaches the answer", async () => {
    await setupCourse();
    recordExam("phase_1", true);
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const write = jest
      .spyOn(studyContentRepository, "markChapterResumed")
      .mockImplementation(() => {
        throw new Error("SQLITE_FULL");
      });

    expect(() => markChapterResumedIfSkipped("lesson_2")).not.toThrow();
    write.mockRestore();
    warn.mockRestore();
  });

  test("the mark survives a backup round trip and disappears on reset", async () => {
    const db = await setupCourse();
    recordExam("phase_1", true);
    markChapterResumedIfSkipped("lesson_2");
    const backup = new ProgressBackupRepository(db as any);
    const snapshot = backup.exportProgressSnapshot();

    backup.resetAllUserProgress();
    expect(statusOf("lesson_2")).not.toBe("in_progress");
    expect(db.select().from(studyMilestones).all()).toEqual([]);

    backup.restoreProgressSnapshot(snapshot);
    expect(statusOf("lesson_2")).toBe("in_progress");
    expect(statusOf("lesson_3")).toBe("skipped");
  });
});

describe("remediation after an early phase exam", () => {
  const loadSteps = () =>
    loadLessonRoundForMode("lesson_4", "remediation", "phase_1").steps.flatMap((step) =>
      "word" in step ? [`${step.type}:${step.word.id}`] : []
    );

  test("explains a word that was never answered and stops doing so after its question", async () => {
    await setupCourse();
    await recordExerciseAttempt({
      itemId: "w_1_1",
      skillPillar: "vocabulary",
      isCorrect: false,
      responseTimeMs: 1000,
    });
    recordExam("phase_1", false, ["w_1_1", "w_2_1"]);

    const steps = loadSteps();
    const introIdx = steps.indexOf("intro:w_2_1");
    expect(introIdx).toBeGreaterThanOrEqual(0);
    expect(steps[introIdx + 1]).toBe("surayt_to_nl:w_2_1");
    expect(steps).not.toContain("intro:w_1_1");
    expect(new Set(steps.map((s) => s.split(":")[1])).size).toBe(5);

    // Only showing the card changes nothing: the next load still explains the word.
    expect(loadSteps()).toContain("intro:w_2_1");

    await recordExerciseAttempt({
      itemId: "w_2_1",
      skillPillar: "vocabulary",
      isCorrect: true,
      responseTimeMs: 1000,
    });
    expect(loadSteps()).not.toContain("intro:w_2_1");
  });
});
