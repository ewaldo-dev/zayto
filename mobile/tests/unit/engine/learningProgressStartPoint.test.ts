import type { ExamResultRow, LessonWithProgress } from "../../../src/core/db/repositories";
import { resolveLearningProgress } from "../../../src/engine/learningProgress";
import { useRenewedPath } from "../../helpers/renewedPath";
import { makeExamResult, makeLesson } from "./learningProgressFixtures";

const PASSED: Partial<LessonWithProgress> = { learnedWords: 10, examPassed: true };
const READY: Partial<LessonWithProgress> = {
  learnedWords: 10,
  hasAttemptedExam: true,
  isPractised: true,
};

const course = (overrides: Record<number, Partial<LessonWithProgress>> = {}) =>
  Array.from({ length: 10 }, (_, i) => makeLesson(i + 1, overrides[i + 1]));
const passed = (...phaseIds: number[]): Record<string, ExamResultRow> =>
  Object.fromEntries(phaseIds.map((id) => [`phase_${id}`, makeExamResult(`phase_${id}`)]));
const resolve = (
  startPhaseId: number | null,
  lessons = course(),
  results: Record<string, ExamResultRow> = {}
) => resolveLearningProgress(lessons, results, [], 0, null, "speak", startPhaseId);
const statuses = (snap: ReturnType<typeof resolve>) =>
  snap.phases.flatMap((phase) => phase.lessons).map((lesson) => lesson.displayStatus);

beforeEach(() => useRenewedPath());
afterEach(() => jest.restoreAllMocks());

describe("a start point further on the path", () => {
  it("recommends the first chapter from the start point on", () => {
    const snap = resolve(103);
    expect(snap.primaryAction).toMatchObject({ kind: "lesson", lesson: { orderIndex: 5 } });
    expect(snap.currentPhase?.phase.id).toBe(103);
    expect(snap.openPhaseExam?.examKey).toBe("phase_103");
  });

  it("opens every chapter before it, without calling them passed or skipped", () => {
    const snap = resolve(103, course({ 1: PASSED, 2: { learnedWords: 3, isResumed: true } }));
    expect(statuses(snap).slice(0, 6)).toEqual([
      "passed",
      "in_progress",
      "before_start",
      "before_start",
      "available",
      "locked",
    ]);
    expect(snap.phases[0]).toMatchObject({
      isBeforeStart: true,
      phaseExamPassed: false,
      passedChapters: 1,
      resumedChapters: 1,
      skippedChapters: 0,
    });
  });

  it("never recommends or counts an exam before it, and keeps those exams open", () => {
    const lessons = course({ 1: PASSED, 2: PASSED, 3: READY, 4: READY });
    const snap = resolve(103, lessons);
    expect(snap.primaryAction).toMatchObject({ kind: "lesson", lesson: { orderIndex: 5 } });
    expect(snap.pendingExamsCount).toBe(0);
    for (const phase of snap.phases.slice(0, 2)) {
      expect(phase).toMatchObject({ isPhaseExamUnlocked: true, isPhaseExamReady: false });
    }
    expect(snap.phases[0].isPhaseExamEarly).toBe(false);
    expect(snap.phases[1].isPhaseExamEarly).toBe(true);
  });

  it("keeps later phases locked until the exam of the start phase", () => {
    const snap = resolve(103);
    expect(snap.phases[3].isPhaseUnlocked).toBe(false);
    expect(snap.phases[3].phaseExamLockMessageNl).toBe(
      "Haal eerst Fasetoets 3 om Fase 4 vrij te spelen."
    );
    expect(resolve(103, course(), passed(103)).phases[3].isPhaseUnlocked).toBe(true);
  });

  it("calls a phase before it passed once its exam is passed", () => {
    const [first] = resolve(103, course(), passed(101)).phases;
    expect(first).toMatchObject({ phaseExamPassed: true, skippedChapters: 2 });
    expect(first.isBeforeStart).toBeFalsy();
  });
});

describe("moving the start point", () => {
  it("gives the same snapshot again after moving there and back", () => {
    const lessons = course({ 1: PASSED, 2: READY });
    const before = resolve(101, lessons);
    resolve(104, lessons);
    expect(resolve(101, lessons)).toEqual(before);
  });

  it.each([null, 101, 102, 103, 104, 105])("always leaves a next step from %s", (start) => {
    expect(resolve(start).primaryAction).not.toBeNull();
    expect(resolve(start, course(), passed(101, 102, 103, 104, 105)).primaryAction?.kind).toBe(
      "completed"
    );
  });

  it("changes nothing without a start point or at the first phase", () => {
    expect(resolve(101)).toEqual(resolve(null));
    expect(resolve(101).phases.some((phase) => phase.isBeforeStart)).toBe(false);
  });
});

it("does not claim every chapter after a course that started later", () => {
  const lessons = course(Object.fromEntries([7, 8, 9, 10].map((order) => [order, PASSED])));
  const snap = resolve(104, lessons, passed(104, 105));
  expect(snap.primaryAction).toMatchObject({
    kind: "completed",
    passedChapters: 4,
    beforeStartChapters: 6,
  });
  expect(snap.currentPhase?.phase.id).toBe(105);
});

it("never recommends an exam session that this path does not know", () => {
  const sessions = ["phase_3", "chapter_lesson_03_slomo"].map((examKey) => ({
    examKey,
    examType: "phase" as const,
    currentIndex: 0,
    totalQuestions: 12,
    leaveWarnings: 0,
    startedAt: 0,
    timeLimitSec: 240,
    status: "in_progress" as const,
  }));
  const snap = resolveLearningProgress(course(), {}, sessions, 0, null, "speak", 101);
  expect(snap.primaryAction?.kind).toBe("lesson");
});
