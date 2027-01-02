import type { LessonWithProgress } from "../../../src/core/db/repositories";
import type { LearningGoal } from "../../../src/core/preferences/userPreferencesModel";
import { isScriptMainStep, resolveLearningProgress } from "../../../src/engine/learningProgress";
import {
  resolveScriptPhaseSummary,
  SCRIPT_LESSONS,
} from "../../../src/features/alphabet/engine/scriptCurriculum";
import { useBesidePath } from "../../helpers/besidePath";
import { makeExamResult, makeLesson } from "./learningProgressFixtures";

jest.mock("../../../src/core/db/repositories", () => ({}));

const done = { learnedWords: 10 };
const practised = { ...done, isPractised: true };
const passed = { ...practised, examPassed: true };

function resolve(
  chapters: Partial<LessonWithProgress>[],
  scriptLessonsDone = 0,
  goal: LearningGoal = "speak",
  isScriptExamPassed = false
) {
  const lessons = Array.from({ length: 6 }, (_, idx) => makeLesson(idx + 1, chapters[idx]));
  const script = resolveScriptPhaseSummary(
    Object.fromEntries(
      SCRIPT_LESSONS.slice(0, scriptLessonsDone).map(({ id }) => [
        id,
        { status: "completed", bestScore: 90 },
      ])
    ) as never,
    false,
    isScriptExamPassed ? makeExamResult("phase_script") : null
  );
  return resolveLearningProgress(lessons, {}, [], 0, script, goal);
}

const sideOf = (progress: ReturnType<typeof resolve>) => {
  const side = progress.scriptSideAction;
  return side?.kind === "script_lesson" ? side.lesson.id : (side?.kind ?? null);
};

describe("learning progress beside the script", () => {
  beforeEach(() => useBesidePath());
  afterEach(() => jest.restoreAllMocks());

  test("a new learner starts with the first chapter, and the first script lesson beside it", () => {
    const progress = resolve([]);
    expect(progress.isScriptGateActive).toBe(false);
    expect(progress.chapterLocks["lesson_01"].isLocked).toBe(false);
    expect(progress.primaryAction).toMatchObject({ kind: "lesson", lesson: { id: "lesson_01" } });
    expect(sideOf(progress)).toBe("script_01_letters_a");
    expect(isScriptMainStep(progress)).toBe(false);
  });

  test("a script lesson waits for its own chapter", () => {
    expect(sideOf(resolve([{ learnedWords: 4 }], 1))).toBeNull();
    expect(sideOf(resolve([passed], 1))).toBe("script_02_letters_b");
    expect(sideOf(resolve([passed, passed], 1))).toBe("script_02_letters_b");
  });

  test("the script exam follows the last lesson and its chapter", () => {
    const upTo = (count: number) => Array.from({ length: count }, () => passed);
    expect(sideOf(resolve(upTo(3), 6))).toBeNull();
    expect(resolve(upTo(3), 6).primaryAction?.kind).toBe("phase_exam");
    expect(sideOf(resolve(upTo(6), 6))).toBe("script_phase_exam");
    expect(sideOf(resolve(upTo(6), 6, "speak", true))).toBeNull();
  });

  test("the goal to read and write puts the script first until its exam is passed", () => {
    const progress = resolve([], 2, "read_write");
    expect(progress.primaryAction).toMatchObject({
      kind: "script_lesson",
      lesson: { id: "script_03_letters_c" },
    });
    expect(progress.scriptSideAction).toBeNull();
    expect(isScriptMainStep(progress)).toBe(true);
    expect(progress.chapterLocks["lesson_01"].isLocked).toBe(false);
    expect(resolve([], 6, "read_write").primaryAction?.kind).toBe("script_phase_exam");
    expect(resolve([], 2, "read_write", true).primaryAction?.kind).toBe("lesson");
  });

  test("chapters of known words never push in front of the chapter that is going on", () => {
    const busy = { learnedWords: 4, isPractised: true };
    expect(resolve([busy, done, done]).primaryAction).toMatchObject({
      kind: "lesson",
      lesson: { id: "lesson_01" },
    });
    expect(resolve([practised, done]).primaryAction).toMatchObject({
      kind: "chapter_exam",
      lesson: { id: "lesson_01" },
    });
  });

  test("the exam of a known chapter still comes up when nothing else is left", () => {
    expect(resolve([passed, done, done]).primaryAction).toMatchObject({
      kind: "chapter_exam",
      lesson: { id: "lesson_02" },
    });
  });

  test("the script follows the furthest chapter, also with an unfinished one behind it", () => {
    const busy = { learnedWords: 4, isPractised: true };
    const ahead = [busy, passed, passed, passed, passed];
    expect(sideOf(resolve(ahead, 3))).toBe("script_04_joining_forms");
    expect(sideOf(resolve(ahead, 6))).toBe("script_phase_exam");
    // Known words alone start a chapter on paper, but the learner has not been there.
    expect(sideOf(resolve([busy, {}, {}, {}, { learnedWords: 4 }], 1))).toBeNull();
  });

  test("two finished chapters lock the next one only after practice or a try", () => {
    expect(resolve([done, done]).chapterLocks["lesson_03"].isLocked).toBe(false);
    expect(resolve([done, practised]).chapterLocks["lesson_03"].isLocked).toBe(false);
    expect(resolve([practised, practised]).chapterLocks["lesson_03"]).toMatchObject({
      isLocked: true,
      reason: "too_many_pending_exams",
    });
    const tried = { ...done, hasAttemptedExam: true };
    expect(resolve([tried, practised]).chapterLocks["lesson_03"].isLocked).toBe(true);
  });
});

test("the current path keeps its gate and its count, whatever the goal", () => {
  const progress = resolve([], 0, "read_write");
  expect(progress.isScriptGateActive).toBe(true);
  expect(progress.primaryAction?.kind).toBe("script_lesson");
  expect("scriptSideAction" in progress).toBe(false);
  expect(resolve([done, done]).chapterLocks["lesson_03"].isLocked).toBe(true);
});
