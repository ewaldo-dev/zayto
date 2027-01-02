import {
  learningStartRepository,
  lessonRepository,
  skippedCheckRepository,
} from "../../../src/core/db/repositories";
import { markChapterResumedIfSkipped } from "../../../src/engine/chapterResume";
import { readLearningProgress } from "../../../src/engine/learningProgressReader";
import { runLearningPathTransition } from "../../../src/engine/learningPathTransition";
import { openRenewedLearner } from "../../helpers/renewedLearner";
import { KNOWN_CARDS_PER_CHAPTER, renewedLessonId, useRenewedPath } from "../../helpers/renewedPath";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));

/** One learner who knows chapters 1 to 6 of the new path, and starts at chapter 7. */
let app: Awaited<ReturnType<typeof openRenewedLearner>>;

beforeEach(async () => {
  app = await openRenewedLearner("phase_4_done");
  useRenewedPath();
  runLearningPathTransition();
});
afterEach(() => {
  jest.restoreAllMocks();
  app.sqlDb.close();
});

const findChapter = (chapter: number) =>
  readLearningProgress()
    .phases.flatMap((phase) => phase.lessons)
    .find((lesson) => lesson.id === renewedLessonId(chapter));

describe("one rule for chapters before the start point", () => {
  it("starts the learning path and the dictionary at the same chapter", () => {
    expect(readLearningProgress().activeLessonId).toBe(renewedLessonId(7));
    expect(lessonRepository.getActivePathLessonOrderIndex()).toBe(7);
  });

  it("checks words of those chapters that were never answered, but no word of the path ahead", () => {
    learningStartRepository.choosePhase(105);
    expect(skippedCheckRepository.hasSkippedChapters()).toBe(true);
    const candidates = skippedCheckRepository.getCandidates(renewedLessonId(9), []);
    const lessonIds = new Set(candidates.map((candidate) => candidate.lessonId));
    expect(lessonIds).toContain(renewedLessonId(7));
    expect(lessonIds).not.toContain(renewedLessonId(10));

    learningStartRepository.choosePhase(101);
    const lessonsSpy = jest.spyOn(
      skippedCheckRepository as unknown as { getPathLessons: () => unknown[] },
      "getPathLessons"
    );
    expect(skippedCheckRepository.hasSkippedChapters()).toBe(false);
    expect(lessonsSpy).not.toHaveBeenCalled();
  });

  it("remembers that the learner started such a chapter after all", () => {
    expect(findChapter(1)?.displayStatus).toBe("before_start");
    markChapterResumedIfSkipped(renewedLessonId(1));
    markChapterResumedIfSkipped(renewedLessonId(7));
    expect(findChapter(1)).toMatchObject({ isResumed: true, displayStatus: "in_progress" });
    expect(findChapter(7)?.isResumed).toBe(false);
  });
});

describe("parked chapters of the old path", () => {
  it("count in no total and teach no word", () => {
    const progress = readLearningProgress();
    expect(progress.totalChaptersCount).toBe(10);
    expect(lessonRepository.getAllWithProgress().map((lesson) => lesson.totalWords)).toEqual(
      Array(10).fill(KNOWN_CARDS_PER_CHAPTER + 1)
    );
    expect(findChapter(7)?.knownFromEarlier).toBe(0);
  });

  it("are no part of the gaps, the curriculum words, or the sentences", () => {
    learningStartRepository.choosePhase(105);
    const pathIds = lessonRepository.getAllWithProgress().map((lesson) => lesson.id);
    for (const { lessonId } of skippedCheckRepository.getCandidates(renewedLessonId(9), [])) {
      expect(pathIds).toContain(lessonId);
    }
    expect(lessonRepository.getCurriculumWordIdsUpToOrder(10).length).toBeLessThanOrEqual(
      10 * (KNOWN_CARDS_PER_CHAPTER + 1)
    );
    expect(lessonRepository.getFallbackDialogueSentencesForPriorLessons(10, new Set())).toEqual([]);
  });
});
