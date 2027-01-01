import { ne } from "drizzle-orm";
import { setupTrackerDb as setupDb } from "../../setup/trackerHarness";
import { seedSampleAlphabet, seedSampleCurriculum } from "./devSeedTestHelpers";
import {
  ProgressBackupRepository,
  skippedCheckRepository,
} from "../../../src/core/db/repositories";
import {
  computeProfileFingerprint,
  resolveDevExperienceConfig,
} from "../../../src/dev/devConfigResolver";
import type { DevStartupConfig } from "../../../src/dev/devPresets";
import { DevSeedRepository } from "../../../src/dev/DevSeedRepository";
import { markChapterResumedIfSkipped } from "../../../src/engine/chapterResume";
import { examResults } from "../../../src/db/schema";

jest.mock("../../../src/db/client", () => ({
  getDb: jest.fn(),
}));

async function seed(preset: DevStartupConfig["preset"]) {
  const db = await setupDb();
  seedSampleCurriculum(db);
  seedSampleAlphabet(db);
  const profile = resolveDevExperienceConfig({ enabled: true, preset }, {});
  new DevSeedRepository(db as never).applyProfile(profile, computeProfileFingerprint(profile));
  return db;
}

const candidateLessons = (currentLessonId: string, batch: string[] = []) => [
  ...new Set(
    skippedCheckRepository.getCandidates(currentLessonId, batch).map((word) => word.lessonId)
  ),
];

describe("SkippedCheckRepository", () => {
  test("offers nothing while no phase exam skipped a chapter", async () => {
    await seed("phase_1_done");
    expect(skippedCheckRepository.hasSkippedChapters()).toBe(false);
    expect(skippedCheckRepository.getCandidates("lesson_05", [])).toEqual([]);
  });

  test("reads no chapters after only Fasetoets 1", async () => {
    const db = await seed("phase_1_done");
    db.delete(examResults).where(ne(examResults.examKey, "phase_script")).run();
    db.insert(examResults)
      .values({ examKey: "phase_script", examType: "phase", passed: 1 })
      .onConflictDoNothing()
      .run();
    const select = jest.spyOn(db, "select");
    expect(skippedCheckRepository.hasSkippedChapters()).toBe(false);
    expect(select).toHaveBeenCalledTimes(1);
    select.mockRestore();
  });

  test("offers only unanswered words of skipped chapters", async () => {
    await seed("phase_skipped");
    expect(skippedCheckRepository.hasSkippedChapters()).toBe(true);

    const words = skippedCheckRepository.getCandidates("lesson_05", []);
    expect(words.length).toBeGreaterThan(0);
    expect(candidateLessons("lesson_05")).toEqual(
      expect.not.arrayContaining(["lesson_01", "lesson_05", "lesson_06"])
    );
    expect(words.map((w) => w.word.id)).not.toContain("lesson_02_w1");

    const [first] = words;
    expect(skippedCheckRepository.getCandidates("lesson_05", [first.wordId])).toHaveLength(
      words.length - 1
    );
  });

  test("leaves out the open lesson and a chapter that was started again", async () => {
    await seed("phase_skipped");
    expect(candidateLessons("lesson_03")).not.toContain("lesson_03");

    markChapterResumedIfSkipped("lesson_04");
    expect(candidateLessons("lesson_05")).not.toContain("lesson_04");
  });

  test("keeps the checked words through export, reset, and restore", async () => {
    const db = await seed("phase_skipped");
    const answer = { wordId: "lesson_03_w1", lessonId: "lesson_03", isCorrect: true };
    expect(skippedCheckRepository.recordAnswer(answer)).toBe(false);
    skippedCheckRepository.takeRecommendation();
    const stored = skippedCheckRepository.readState();

    const backup = new ProgressBackupRepository(db as never);
    const snapshot = JSON.parse(JSON.stringify(backup.exportProgressSnapshot()));
    backup.resetAllUserProgress();
    expect(skippedCheckRepository.readState().pending).toEqual({});

    backup.restoreProgressSnapshot(snapshot);
    expect(skippedCheckRepository.readState()).toEqual(stored);
  });
});

describe("takeRecommendation", () => {
  const missThree = (lessonId: string) => {
    for (const word of [1, 2, 3]) {
      skippedCheckRepository.recordAnswer({
        wordId: `${lessonId}_w${word}`,
        lessonId,
        isCorrect: false,
      });
    }
  };

  test("names a chapter with many mistakes once", async () => {
    await seed("phase_skipped");
    expect(skippedCheckRepository.takeRecommendation()).toBeNull();

    missThree("lesson_03");
    expect(skippedCheckRepository.takeRecommendation()).toBe("lesson_03");
    expect(skippedCheckRepository.takeRecommendation()).toBeNull();
  });

  test("keeps quiet about a chapter that is no longer skipped", async () => {
    await seed("phase_skipped");
    missThree("lesson_03");
    markChapterResumedIfSkipped("lesson_03");
    expect(skippedCheckRepository.takeRecommendation()).toBeNull();
  });
});
