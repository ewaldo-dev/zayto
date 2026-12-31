import {
  ActiveExamSessionSummary,
  ExamResultRow,
  LessonWithProgress,
} from "../../../src/core/db/repositories";
import { resolveLearningProgress } from "../../../src/engine/learningProgress";
import { resolveScriptPhaseSummary } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { makeCourse16, makeExamResult, makeLesson } from "./learningProgressFixtures";

const NOW_MS = 1_700_000_000_000;
const PASSED: Partial<LessonWithProgress> = { learnedWords: 10, totalWords: 10, examPassed: true };
const HALF: Partial<LessonWithProgress> = { learnedWords: 4, totalWords: 10 };
const READY: Partial<LessonWithProgress> = { learnedWords: 10, totalWords: 10 };

function passedPhaseExams(...phaseIds: number[]): Record<string, ExamResultRow> {
  return Object.fromEntries(
    phaseIds.map((id) => [`phase_${id}`, makeExamResult(`phase_${id}`)] as const)
  );
}

function makeSession(examKey: string): ActiveExamSessionSummary {
  return {
    examKey,
    examType: examKey.startsWith("phase_") ? "phase" : "chapter",
    currentIndex: 2,
    totalQuestions: 12,
    leaveWarnings: 0,
    startedAt: NOW_MS - 30_000,
    timeLimitSec: 240,
    status: "in_progress",
  };
}

function statusOf(snap: ReturnType<typeof resolveLearningProgress>, lessonId: string) {
  return snap.phases.flatMap((p) => p.lessons).find((l) => l.id === lessonId)?.displayStatus;
}

describe("early phase exam", () => {
  test("the exam of the current phase is open with unfinished chapters, later ones are not", () => {
    const snap = resolveLearningProgress(makeCourse16({ 1: PASSED, 2: HALF }), {}, [], NOW_MS);

    expect(snap.phases[0]).toMatchObject({
      isPhaseExamUnlocked: true,
      isPhaseExamEarly: true,
      isPhaseExamReady: false,
      phaseExamLockMessageNl: null,
    });
    expect(snap.phases[1].isPhaseExamUnlocked).toBe(false);
    expect(snap.primaryAction?.kind).toBe("lesson");
    expect(snap.openPhaseExam).toEqual({
      examKey: "phase_1",
      displayPhaseNum: 2,
      needsRemediation: false,
      remediationLessonId: "lesson_04",
    });
  });

  test("an exam with all chapters passed is ready, not early", () => {
    const snap = resolveLearningProgress(
      makeCourse16({ 1: PASSED, 2: PASSED, 3: PASSED, 4: PASSED }),
      {},
      [],
      NOW_MS
    );
    expect(snap.phases[0]).toMatchObject({ isPhaseExamEarly: false, isPhaseExamReady: true });
  });

  test("a failed early exam keeps the lesson as next step and reports the open remediation", () => {
    const results = {
      phase_1: makeExamResult("phase_1", { passed: false, needsRemediation: true, passedAt: null }),
    };
    const snap = resolveLearningProgress(makeCourse16({ 1: PASSED, 2: HALF }), results, [], NOW_MS);

    expect(snap.primaryAction).toMatchObject({ kind: "lesson", lesson: { id: "lesson_02" } });
    expect(snap.openPhaseExam?.needsRemediation).toBe(true);
    expect(snap.phases[0].skippedChapters).toBe(0);
  });

  test("a chapter in a much later phase points to the exam that is open now", () => {
    const snap = resolveLearningProgress(makeCourse16({ 1: HALF }), {}, [], NOW_MS);

    expect(snap.chapterLocks["lesson_05"].messageNl).toBe(
      "Haal eerst Fasetoets 2 om Fase 3 vrij te spelen."
    );
    expect(snap.chapterLocks["lesson_15"].messageNl).toBe(
      "Je bent nu in Fase 2. Haal eerst Fasetoets 2."
    );
    expect(snap.phases[3].phaseExamLockMessageNl).toBe(
      "Je bent nu in Fase 2. Haal eerst Fasetoets 2."
    );
  });

  test("the script gate also locks the phase exam", () => {
    const script = resolveScriptPhaseSummary({}, false, null);
    const snap = resolveLearningProgress(makeCourse16(), {}, [], NOW_MS, script);

    expect(snap.isScriptGateActive).toBe(true);
    expect(snap.phases[0].isPhaseExamUnlocked).toBe(false);
    expect(snap.phases[0].isPhaseExamEarly).toBe(false);
    expect(snap.phases[0].phaseExamLockMessageNl).toContain("Fasetoets 1");
    expect(snap.openPhaseExam).toBeNull();
  });

  test("a passed phase exam counts as progress, so the script gate never comes back", () => {
    const script = resolveScriptPhaseSummary({}, false, null);
    const snap = resolveLearningProgress(makeCourse16(), passedPhaseExams(1), [], NOW_MS, script);
    expect(snap.isScriptGateActive).toBe(false);
  });
});

describe("skipped chapters", () => {
  test("skipping halfway keeps passed chapters and marks every other one, half ones included", () => {
    const snap = resolveLearningProgress(
      makeCourse16({ 1: PASSED, 2: HALF, 3: READY }),
      passedPhaseExams(1),
      [],
      NOW_MS
    );

    expect(
      ["lesson_01", "lesson_02", "lesson_03", "lesson_04"].map((id) => statusOf(snap, id))
    ).toEqual(["passed", "skipped", "skipped", "skipped"]);
    expect(snap.phases[0]).toMatchObject({
      passedChapters: 1,
      skippedChapters: 3,
      resumedChapters: 0,
    });
    expect(snap.chapterLocks["lesson_04"].isLocked).toBe(false);
    expect(snap.currentPhase?.phase.id).toBe(2);
    expect(snap.primaryAction).toMatchObject({ kind: "lesson", lesson: { id: "lesson_05" } });
  });

  test("open exams of a skipped phase do not use up the limit of 2 or become a next step", () => {
    const snap = resolveLearningProgress(
      makeCourse16({ 1: READY, 2: { ...READY, needsRemediation: true }, 5: READY }),
      passedPhaseExams(1),
      [makeSession("chapter_lesson_01")],
      NOW_MS
    );

    expect(snap.pendingChapterExamsCount).toBe(1);
    expect(snap.chapterLocks["lesson_06"].isLocked).toBe(false);
    expect(snap.primaryAction).toMatchObject({
      kind: "chapter_exam",
      examKey: "chapter_lesson_05",
      secondaryLesson: { id: "lesson_06" },
    });
  });

  test("a running retake of a passed chapter can still be resumed", () => {
    const snap = resolveLearningProgress(
      makeCourse16({ 1: PASSED }),
      passedPhaseExams(1),
      [makeSession("chapter_lesson_01")],
      NOW_MS
    );
    expect(snap.primaryAction?.kind).toBe("resume_exam");
  });

  test.each<[string, Partial<LessonWithProgress>, string]>([
    ["no learned words yet", {}, "in_progress"],
    ["some learned words", HALF, "in_progress"],
    ["all words learned", READY, "ready_for_exam"],
    ["a failed chapter exam", { ...HALF, needsRemediation: true }, "needs_remediation"],
    ["a passed chapter exam", PASSED, "passed"],
  ])("a resumed chapter with %s shows the right status", (_label, overrides, expected) => {
    const snap = resolveLearningProgress(
      makeCourse16({ 2: { ...overrides, isResumed: true } }),
      passedPhaseExams(1),
      [],
      NOW_MS
    );
    const isPassed = expected === "passed";

    expect(statusOf(snap, "lesson_02")).toBe(expected);
    expect(snap.phases[0]).toMatchObject({
      passedChapters: isPassed ? 1 : 0,
      resumedChapters: isPassed ? 0 : 1,
      skippedChapters: 3,
    });
    expect(snap.primaryAction).toMatchObject({ kind: "lesson", lesson: { id: "lesson_05" } });
  });

  test("a leftover resumed mark has no effect while the phase exam is not passed", () => {
    const snap = resolveLearningProgress(
      makeCourse16({ 1: PASSED, 2: { isResumed: true } }),
      {},
      [],
      NOW_MS
    );
    expect(statusOf(snap, "lesson_02")).toBe("available");
    expect(statusOf(snap, "lesson_03")).toBe("locked");
    expect(snap.phases[0].resumedChapters).toBe(0);
  });
});

describe("completing the course with skipped chapters", () => {
  const makeCourse45 = (overridesFor: (order: number) => Partial<LessonWithProgress>) =>
    Array.from({ length: 45 }, (_, idx) => makeLesson(idx + 1, overridesFor(idx + 1)));
  const allPhases = passedPhaseExams(1, 2, 3, 4, 5, 6, 7, 8, 9);

  test("31 passed and 14 skipped completes the course and adds up to 45", () => {
    const snap = resolveLearningProgress(
      makeCourse45((order) => (order <= 31 ? PASSED : {})),
      allPhases,
      [],
      NOW_MS
    );
    expect(snap.primaryAction).toMatchObject({
      kind: "completed",
      passedChapters: 31,
      skippedChapters: 14,
      resumedChapters: 0,
      totalChapters: 45,
      firstSkippedLesson: { id: "lesson_32" },
    });
    expect(snap.openPhaseExam).toBeNull();
  });

  test("passed, skipped and resumed never overlap", () => {
    const snap = resolveLearningProgress(
      makeCourse45((order) =>
        order <= 31 ? { ...PASSED, isResumed: true } : { isResumed: order === 40 }
      ),
      allPhases,
      [],
      NOW_MS
    );
    expect([
      snap.passedChaptersCount,
      snap.phases.reduce((sum, phase) => sum + phase.skippedChapters, 0),
      snap.phases.reduce((sum, phase) => sum + phase.resumedChapters, 0),
    ]).toEqual([31, 13, 1]);
    for (const phase of snap.phases) {
      expect(phase.passedChapters + phase.skippedChapters + phase.resumedChapters).toBe(
        phase.totalChapters
      );
    }
  });

  test("the refresh lesson is never a skipped chapter", () => {
    const snap = resolveLearningProgress(
      makeCourse45((order) =>
        order === 3 ? { ...PASSED, bestExamScore: 95 } : { bestExamScore: 20 }
      ),
      allPhases,
      [],
      NOW_MS
    );
    expect(snap.primaryAction).toMatchObject({
      kind: "completed",
      refreshLesson: { id: "lesson_03" },
    });
  });

  test("with nothing passed there is no refresh lesson, but a first skipped lesson", () => {
    const snap = resolveLearningProgress(
      makeCourse45(() => ({})),
      allPhases,
      [],
      NOW_MS
    );
    expect(snap.primaryAction).toMatchObject({
      kind: "completed",
      passedChapters: 0,
      skippedChapters: 45,
      refreshLesson: null,
      firstSkippedLesson: { id: "lesson_01" },
    });
  });
});
