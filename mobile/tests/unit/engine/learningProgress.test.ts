import {
  ActiveExamSessionSummary,
  ChapterState,
  ExamResultRow,
  LessonWithProgress,
} from "../../../src/core/db/repositories";
import { resolveLearningProgress } from "../../../src/engine/learningProgress";
import {
  resolveScriptPhaseSummary,
  SCRIPT_LESSONS,
  ScriptPhaseSummary,
} from "../../../src/features/alphabet/engine/scriptCurriculum";

function makeLesson(
  orderIndex: number,
  overrides: Partial<LessonWithProgress> = {}
): LessonWithProgress {
  const id = `lesson_${String(orderIndex).padStart(2, "0")}`;
  const totalWords = overrides.totalWords ?? 10;
  const learnedWords = overrides.learnedWords ?? 0;
  const progressPercent =
    overrides.progressPercent ??
    (totalWords > 0 ? Math.round((learnedWords / totalWords) * 100) : 0);
  const examPassed = overrides.examPassed ?? false;
  const needsRemediation = overrides.needsRemediation ?? false;

  let chapterState: ChapterState = "upcoming";
  if (examPassed) {
    chapterState = "passed";
  } else if (totalWords > 0 && learnedWords >= totalWords) {
    chapterState = needsRemediation ? "needs_remediation" : "ready_for_exam";
  } else if (learnedWords > 0) {
    chapterState = "in_progress";
  }

  return {
    id,
    slug: `les-${orderIndex}`,
    titleNl: `Les ${orderIndex}`,
    titleSuraytLat: `Suryoyo ${orderIndex}`,
    titleSuraytSerto: "ܫܠܳܡܐ",
    locationTheme: "Midyat",
    cefrLevel: orderIndex <= 8 ? "A1" : "A2",
    orderIndex,
    coursePart: orderIndex <= 16 ? 1 : 2,
    sourceSection: orderIndex <= 16 ? `1.${orderIndex}` : `2.${orderIndex - 16}`,
    descriptionNl: "Testles",
    totalWords,
    learnedWords,
    masteredWords: 0,
    progressPercent,
    examPassed,
    bestExamScore: examPassed ? 90 : null,
    needsRemediation,
    hasAttemptedExam: overrides.hasAttemptedExam ?? (examPassed || needsRemediation),
    chapterState,
    ...overrides,
  };
}

function makeCourse16(
  overridesByOrder: Record<number, Partial<LessonWithProgress>> = {}
): LessonWithProgress[] {
  return Array.from({ length: 16 }, (_, idx) => {
    const order = idx + 1;
    return makeLesson(order, overridesByOrder[order]);
  });
}

describe("resolveLearningProgress (SSOT decision table)", () => {
  test("1. Brand new learner starts on Lesson 1 with 0/16 chapters and 0 pending exams", () => {
    const lessons = makeCourse16();
    const snap = resolveLearningProgress(lessons, {}, [], 1_000_000);

    expect(snap.passedChaptersCount).toBe(0);
    expect(snap.totalChaptersCount).toBe(16);
    expect(snap.pendingExamsCount).toBe(0);
    expect(snap.currentPhase?.phase.id).toBe(1);
    expect(snap.activeLessonId).toBe("lesson_01");
    expect(snap.primaryAction?.kind).toBe("lesson");
    if (snap.primaryAction?.kind === "lesson") {
      expect(snap.primaryAction.lesson.id).toBe("lesson_01");
    }
  });

  test("2. Mid-lesson learner resumes in_progress Lesson 1", () => {
    const lessons = makeCourse16({ 1: { learnedWords: 4, totalWords: 10 } });
    const snap = resolveLearningProgress(lessons, {}, [], 1_000_000);

    expect(snap.primaryAction?.kind).toBe("lesson");
    if (snap.primaryAction?.kind === "lesson") {
      expect(snap.primaryAction.lesson.id).toBe("lesson_01");
      expect(snap.primaryAction.lesson.progressPercent).toBe(40);
    }
  });

  test("3. Chapter at 100% words without passed exam surfaces chapter_exam with Lesson 2 escape hatch", () => {
    const lessons = makeCourse16({ 1: { learnedWords: 10, totalWords: 10 } });
    const snap = resolveLearningProgress(lessons, {}, [], 1_000_000);

    expect(snap.pendingExamsCount).toBe(1);
    expect(snap.activeLessonId).toBe("lesson_01");
    expect(snap.primaryAction?.kind).toBe("chapter_exam");
    if (snap.primaryAction?.kind === "chapter_exam") {
      expect(snap.primaryAction.examKey).toBe("chapter_lesson_01");
      expect(snap.primaryAction.secondaryLesson?.id).toBe("lesson_02");
    }
  });

  test("4. Failed chapter exam requiring remediation surfaces remediate_exam directly", () => {
    const lessons = makeCourse16({
      1: { learnedWords: 10, totalWords: 10, needsRemediation: true },
    });
    const snap = resolveLearningProgress(lessons, {}, [], 1_000_000);

    expect(snap.pendingExamsCount).toBe(1);
    expect(snap.primaryAction?.kind).toBe("remediate_exam");
    if (snap.primaryAction?.kind === "remediate_exam") {
      expect(snap.primaryAction.examKey).toBe("chapter_lesson_01");
      expect(snap.primaryAction.secondaryLesson?.id).toBe("lesson_02");
    }
  });

  test("5. Defensive guard ignores needsRemediation on an already-passed chapter", () => {
    const lessons = makeCourse16({
      1: {
        learnedWords: 10,
        totalWords: 10,
        examPassed: true,
        needsRemediation: true,
        chapterState: "passed",
      },
    });
    const snap = resolveLearningProgress(lessons, {}, [], 1_000_000);

    expect(snap.passedChaptersCount).toBe(1);
    expect(snap.pendingExamsCount).toBe(0);
    expect(snap.primaryAction?.kind).toBe("lesson");
    if (snap.primaryAction?.kind === "lesson") {
      expect(snap.primaryAction.lesson.id).toBe("lesson_02");
    }
  });

  test("6. Live in-progress exam session with remaining time takes highest priority (resume_exam)", () => {
    const lessons = makeCourse16({ 1: { learnedWords: 10, totalWords: 10 } });
    const nowMs = 1_700_000_060_000;
    const activeSessions: ActiveExamSessionSummary[] = [
      {
        examKey: "chapter_lesson_01",
        examType: "chapter",
        currentIndex: 4,
        totalQuestions: 12,
        leaveWarnings: 0,
        startedAt: nowMs - 60_000,
        timeLimitSec: 240,
        status: "in_progress",
      },
    ];

    const snap = resolveLearningProgress(lessons, {}, activeSessions, nowMs);

    expect(snap.primaryAction?.kind).toBe("resume_exam");
    if (snap.primaryAction?.kind === "resume_exam") {
      expect(snap.primaryAction.remainingSec).toBe(180);
      expect(snap.primaryAction.session.currentIndex).toBe(4);
    }
  });

  test("7. Expired exam session surfaces expired_exam instead of resume_exam", () => {
    const lessons = makeCourse16({ 1: { learnedWords: 10, totalWords: 10 } });
    const nowMs = 1_700_000_500_000;
    const activeSessions: ActiveExamSessionSummary[] = [
      {
        examKey: "chapter_lesson_01",
        examType: "chapter",
        currentIndex: 7,
        totalQuestions: 12,
        leaveWarnings: 0,
        startedAt: nowMs - 300_000,
        timeLimitSec: 240,
        status: "in_progress",
      },
    ];

    const snap = resolveLearningProgress(lessons, {}, activeSessions, nowMs);

    expect(snap.primaryAction?.kind).toBe("expired_exam");
    if (snap.primaryAction?.kind === "expired_exam") {
      expect(snap.primaryAction.session.examKey).toBe("chapter_lesson_01");
    }
  });

  test("8. All 4 chapters of Phase 1 passed unlocks phase_exam and keeps Phase 2 locked until passed", () => {
    const lessons = makeCourse16({
      1: { learnedWords: 10, totalWords: 10, examPassed: true },
      2: { learnedWords: 10, totalWords: 10, examPassed: true },
      3: { learnedWords: 10, totalWords: 10, examPassed: true },
      4: { learnedWords: 10, totalWords: 10, examPassed: true },
    });

    const snap = resolveLearningProgress(lessons, {}, [], 1_000_000);

    expect(snap.passedChaptersCount).toBe(4);
    expect(snap.pendingExamsCount).toBe(1);
    expect(snap.activePhaseExamKey).toBe("phase_1");
    expect(snap.activeLessonId).toBeNull();
    expect(snap.currentPhase?.phase.id).toBe(1);
    expect(snap.phases[0].isPhaseExamUnlocked).toBe(true);
    expect(snap.phases[1].isPhaseUnlocked).toBe(false);
    expect(snap.chapterLocks["lesson_05"].isLocked).toBe(true);
    expect(snap.chapterLocks["lesson_05"].reason).toBe("previous_phase_exam");
    expect(snap.primaryAction?.kind).toBe("phase_exam");
    if (snap.primaryAction?.kind === "phase_exam") {
      expect(snap.primaryAction.examKey).toBe("phase_1");
      expect(snap.primaryAction.needsRemediation).toBe(false);
      expect(snap.primaryAction.secondaryLesson).toBeNull();
    }
  });

  test("9. Failed phase exam sets needsRemediation and targets last chapter of that phase", () => {
    const lessons = makeCourse16({
      1: { learnedWords: 10, totalWords: 10, examPassed: true },
      2: { learnedWords: 10, totalWords: 10, examPassed: true },
      3: { learnedWords: 10, totalWords: 10, examPassed: true },
      4: { learnedWords: 10, totalWords: 10, examPassed: true },
    });
    const examResults: Record<string, ExamResultRow> = {
      phase_1: {
        examKey: "phase_1",
        examType: "phase",
        passed: false,
        bestScore: 70,
        attempts: 1,
        needsRemediation: true,
        remediationWordIds: ["w1"],
        passedAt: null,
      },
    };

    const snap = resolveLearningProgress(lessons, examResults, [], 1_000_000);

    expect(snap.primaryAction?.kind).toBe("phase_exam");
    if (snap.primaryAction?.kind === "phase_exam") {
      expect(snap.primaryAction.needsRemediation).toBe(true);
      expect(snap.primaryAction.remediationTargetLessonId).toBe("lesson_04");
    }
  });

  test("10. Non-linear learner with multiple pending exams gets earliest exam and accurate pendingExamsCount", () => {
    const lessons = makeCourse16({
      1: { learnedWords: 10, totalWords: 10 },
      2: { learnedWords: 5, totalWords: 10 },
      3: { learnedWords: 10, totalWords: 10, needsRemediation: true },
    });

    const snap = resolveLearningProgress(lessons, {}, [], 1_000_000);

    expect(snap.pendingExamsCount).toBe(2);
    expect(snap.primaryAction?.kind).toBe("chapter_exam");
    if (snap.primaryAction?.kind === "chapter_exam") {
      expect(snap.primaryAction.lesson.id).toBe("lesson_01");
      expect(snap.primaryAction.secondaryLesson).toBeNull();
    }
  });

  test("11. Empty lesson (totalWords === 0) is excluded from counts and does not deadlock phase completion", () => {
    const lessons = [
      makeLesson(1, { learnedWords: 10, totalWords: 10, examPassed: true }),
      makeLesson(2, { learnedWords: 0, totalWords: 0 }),
      makeLesson(3, { learnedWords: 10, totalWords: 10, examPassed: true }),
      makeLesson(4, { learnedWords: 10, totalWords: 10, examPassed: true }),
    ];

    const snap = resolveLearningProgress(lessons, {}, [], 1_000_000);

    expect(snap.totalChaptersCount).toBe(3);
    expect(snap.passedChaptersCount).toBe(3);
    expect(snap.primaryAction?.kind).toBe("phase_exam");
    if (snap.primaryAction?.kind === "phase_exam") {
      expect(snap.primaryAction.examKey).toBe("phase_1");
    }
  });

  test("12. All words 100% learned across all 16 chapters but exams still pending never falls back to Lesson 1 lesson mode", () => {
    const overrides: Record<number, Partial<LessonWithProgress>> = {};
    for (let i = 1; i <= 16; i++) {
      overrides[i] = { learnedWords: 10, totalWords: 10, examPassed: i !== 16 };
    }
    const lessons = makeCourse16(overrides);
    const examResults: Record<string, ExamResultRow> = {
      phase_1: {
        examKey: "phase_1",
        examType: "phase",
        passed: true,
        bestScore: 90,
        attempts: 1,
        needsRemediation: false,
        remediationWordIds: [],
        passedAt: 1000,
      },
      phase_2: {
        examKey: "phase_2",
        examType: "phase",
        passed: true,
        bestScore: 90,
        attempts: 1,
        needsRemediation: false,
        remediationWordIds: [],
        passedAt: 1000,
      },
      phase_3: {
        examKey: "phase_3",
        examType: "phase",
        passed: true,
        bestScore: 90,
        attempts: 1,
        needsRemediation: false,
        remediationWordIds: [],
        passedAt: 1000,
      },
    };

    const snap = resolveLearningProgress(lessons, examResults, [], 1_000_000);

    expect(snap.primaryAction?.kind).toBe("chapter_exam");
    if (snap.primaryAction?.kind === "chapter_exam") {
      expect(snap.primaryAction.lesson.id).toBe("lesson_16");
      expect(snap.primaryAction.secondaryLesson).toBeNull();
    }
  });

  test("13. Full course completion (16 chapters + 4 phase exams passed) surfaces completed with weakest-score refreshLesson", () => {
    const overrides: Record<number, Partial<LessonWithProgress>> = {};
    for (let i = 1; i <= 16; i++) {
      overrides[i] = {
        learnedWords: 10,
        totalWords: 10,
        examPassed: true,
        bestExamScore: i === 7 ? 81 : 95,
      };
    }
    const lessons = makeCourse16(overrides);
    const examResults: Record<string, ExamResultRow> = {};
    for (const p of [1, 2, 3, 4]) {
      examResults[`phase_${p}`] = {
        examKey: `phase_${p}`,
        examType: "phase",
        passed: true,
        bestScore: 92,
        attempts: 1,
        needsRemediation: false,
        remediationWordIds: [],
        passedAt: 1000,
      };
    }

    const snap = resolveLearningProgress(lessons, examResults, [], 1_000_000);

    expect(snap.passedChaptersCount).toBe(16);
    expect(snap.passedPhasesCount).toBe(4);
    expect(snap.pendingExamsCount).toBe(0);
    expect(snap.primaryAction?.kind).toBe("completed");
    if (snap.primaryAction?.kind === "completed") {
      expect(snap.primaryAction.refreshLesson?.id).toBe("lesson_07");
    }
  });

  test("14. Brand new learner only has Chapter 1 unlocked; Chapters 2-4 and Phases 2-4 are locked", () => {
    const lessons = makeCourse16();
    const snap = resolveLearningProgress(lessons, {}, [], 1_000_000);

    expect(snap.chapterLocks["lesson_01"].isLocked).toBe(false);
    expect(snap.chapterLocks["lesson_02"]).toMatchObject({
      isLocked: true,
      reason: "previous_chapter_incomplete",
    });
    expect(snap.chapterLocks["lesson_05"]).toMatchObject({
      isLocked: true,
      reason: "previous_phase_exam",
    });
    expect(snap.phases[0].isPhaseExamUnlocked).toBe(false);
    expect(snap.phases[1].isPhaseUnlocked).toBe(false);
  });

  test("15. Max 1 chapter ahead: 1 pending chapter exam unlocks Chapter 2, keeps Chapter 3 locked", () => {
    const lessons = makeCourse16({ 1: { learnedWords: 10, totalWords: 10 } });
    const snap = resolveLearningProgress(lessons, {}, [], 1_000_000);

    expect(snap.pendingChapterExamsCount).toBe(1);
    expect(snap.chapterLocks["lesson_02"].isLocked).toBe(false);
    expect(snap.chapterLocks["lesson_03"].isLocked).toBe(true);
    expect(snap.primaryAction?.kind).toBe("chapter_exam");
    if (snap.primaryAction?.kind === "chapter_exam") {
      expect(snap.primaryAction.secondaryLesson?.id).toBe("lesson_02");
      expect(snap.primaryAction.lockNoteNl).toBeNull();
    }
  });

  test("16. 2 pending chapter exams lock Chapter 3 and remove Hero escape hatch with lockNoteNl", () => {
    const lessons = makeCourse16({
      1: { learnedWords: 10, totalWords: 10 },
      2: { learnedWords: 10, totalWords: 10 },
    });
    const snap = resolveLearningProgress(lessons, {}, [], 1_000_000);

    expect(snap.pendingChapterExamsCount).toBe(2);
    expect(snap.chapterLocks["lesson_03"]).toMatchObject({
      isLocked: true,
      reason: "too_many_pending_exams",
    });
    expect(snap.primaryAction?.kind).toBe("chapter_exam");
    if (snap.primaryAction?.kind === "chapter_exam") {
      expect(snap.primaryAction.secondaryLesson).toBeNull();
      expect(snap.primaryAction.lockNoteNl).toContain("Haal eerst een toets");
    }
  });

  test("17. Passing Chapter 1 while Chapter 2 is pending drops pending count to 1 and unlocks Chapter 3", () => {
    const lessons = makeCourse16({
      1: { learnedWords: 10, totalWords: 10, examPassed: true },
      2: { learnedWords: 10, totalWords: 10 },
    });
    const snap = resolveLearningProgress(lessons, {}, [], 1_000_000);

    expect(snap.pendingChapterExamsCount).toBe(1);
    expect(snap.chapterLocks["lesson_03"].isLocked).toBe(false);
    expect(snap.primaryAction?.kind).toBe("chapter_exam");
    if (snap.primaryAction?.kind === "chapter_exam") {
      expect(snap.primaryAction.lesson.id).toBe("lesson_02");
      expect(snap.primaryAction.secondaryLesson?.id).toBe("lesson_03");
    }
  });

  test("18. Passing Phase 1 exam unlocks Phase 2 Chapter 5 while keeping Chapter 6 locked", () => {
    const lessons = makeCourse16({
      1: { learnedWords: 10, totalWords: 10, examPassed: true },
      2: { learnedWords: 10, totalWords: 10, examPassed: true },
      3: { learnedWords: 10, totalWords: 10, examPassed: true },
      4: { learnedWords: 10, totalWords: 10, examPassed: true },
    });
    const examResults: Record<string, ExamResultRow> = {
      phase_1: {
        examKey: "phase_1",
        examType: "phase",
        passed: true,
        bestScore: 90,
        attempts: 1,
        needsRemediation: false,
        remediationWordIds: [],
        passedAt: 1000,
      },
    };

    const snap = resolveLearningProgress(lessons, examResults, [], 1_000_000);

    expect(snap.phases[1].isPhaseUnlocked).toBe(true);
    expect(snap.chapterLocks["lesson_05"].isLocked).toBe(false);
    expect(snap.chapterLocks["lesson_06"].isLocked).toBe(true);
    expect(snap.primaryAction?.kind).toBe("lesson");
    if (snap.primaryAction?.kind === "lesson") {
      expect(snap.primaryAction.lesson.id).toBe("lesson_05");
    }
  });

  test("19. Shared-word progress in a locked phase stays locked while passed chapters remain unlocked", () => {
    const lessons = makeCourse16({
      5: { learnedWords: 3, totalWords: 10 },
      6: { learnedWords: 10, totalWords: 10, examPassed: true },
    });
    const snap = resolveLearningProgress(lessons, {}, [], 1_000_000);

    expect(snap.phases[1].isPhaseUnlocked).toBe(false);
    expect(snap.chapterLocks["lesson_05"]).toMatchObject({
      isLocked: true,
      reason: "previous_phase_exam",
    });
    expect(snap.chapterLocks["lesson_06"].isLocked).toBe(false);
  });

  test("20. 31-chapter spiral course spans 7 phases and keeps Phase 5 locked until Phase Exam 4 passes", () => {
    const lessons31 = Array.from({ length: 31 }, (_, idx) => {
      const orderIndex = idx + 1;
      return makeLesson(orderIndex, {
        coursePart: orderIndex <= 23 ? 1 : 2,
        learnedWords: orderIndex <= 19 ? 10 : 0,
        totalWords: 10,
        examPassed: orderIndex <= 19,
      });
    });

    const examResultsBeforePhase4: Record<string, ExamResultRow> = {};
    for (const p of [1, 2, 3]) {
      examResultsBeforePhase4[`phase_${p}`] = {
        examKey: `phase_${p}`,
        examType: "phase",
        passed: true,
        bestScore: 90,
        attempts: 1,
        needsRemediation: false,
        remediationWordIds: [],
        passedAt: 1000,
      };
    }

    const beforeSnap = resolveLearningProgress(lessons31, examResultsBeforePhase4, [], 1_000_000);
    expect(beforeSnap.phases).toHaveLength(7);
    expect(beforeSnap.totalChaptersCount).toBe(31);
    expect(beforeSnap.phases[4].isPhaseUnlocked).toBe(false);
    expect(beforeSnap.chapterLocks["lesson_20"].isLocked).toBe(true);

    const examResultsAfterPhase4: Record<string, ExamResultRow> = {
      ...examResultsBeforePhase4,
      phase_4: {
        examKey: "phase_4",
        examType: "phase",
        passed: true,
        bestScore: 88,
        attempts: 1,
        needsRemediation: false,
        remediationWordIds: [],
        passedAt: 2000,
      },
    };

    const afterSnap = resolveLearningProgress(lessons31, examResultsAfterPhase4, [], 1_000_000);
    expect(afterSnap.phases[4].isPhaseUnlocked).toBe(true);
    expect(afterSnap.chapterLocks["lesson_20"].isLocked).toBe(false);
    expect(afterSnap.chapterLocks["lesson_21"].isLocked).toBe(true);
  });

  test("21. Active Part 1 (Het Schrift) promotes script_lesson as primaryAction and gates upcoming Chapter 1", () => {
    const lessons = makeCourse16();
    const scriptPhase: ScriptPhaseSummary = resolveScriptPhaseSummary({}, false);
    const snap = resolveLearningProgress(lessons, {}, [], 1_000_000, scriptPhase);

    expect(snap.isScriptGateActive).toBe(true);
    expect(snap.primaryAction?.kind).toBe("script_lesson");
    if (snap.primaryAction?.kind === "script_lesson") {
      expect(snap.primaryAction.lesson.id).toBe("script_01_letters_a");
      expect(snap.primaryAction.completedCount).toBe(0);
      expect(snap.primaryAction.totalCount).toBe(6);
    }
    expect(snap.chapterLocks["lesson_01"]).toMatchObject({
      isLocked: true,
      reason: "script_phase_incomplete",
    });
  });

  test("22. Backwards compatibility: learners with existing Chapter 1 progress are never locked out by script gate", () => {
    const lessons = makeCourse16({ 1: { learnedWords: 2, totalWords: 10 } });
    const scriptPhase: ScriptPhaseSummary = resolveScriptPhaseSummary({}, false);
    const snap = resolveLearningProgress(lessons, {}, [], 1_000_000, scriptPhase);

    expect(snap.isScriptGateActive).toBe(false);
    expect(snap.chapterLocks["lesson_01"].isLocked).toBe(false);
    expect(snap.primaryAction?.kind).toBe("lesson");
    if (snap.primaryAction?.kind === "lesson") {
      expect(snap.primaryAction.lesson.id).toBe("lesson_01");
    }
  });

  test("23. Passing placement check (isSkipped = true) or completing all 5 script lessons unlocks Chapter 1", () => {
    const lessons = makeCourse16();
    const skippedScript: ScriptPhaseSummary = resolveScriptPhaseSummary({}, true);
    const snapSkipped = resolveLearningProgress(lessons, {}, [], 1_000_000, skippedScript);

    expect(snapSkipped.isScriptGateActive).toBe(false);
    expect(snapSkipped.chapterLocks["lesson_01"].isLocked).toBe(false);
    expect(snapSkipped.primaryAction?.kind).toBe("lesson");
  });

  test("24. Completing all 5 script lessons without Fasetoets 1 omits placement test from Chapter 1 lock message", () => {
    const lessons = makeCourse16();
    const allLessonsDone: ScriptPhaseSummary = resolveScriptPhaseSummary(
      Object.fromEntries(
        SCRIPT_LESSONS.map((l) => [l.id, { status: "completed" as const, bestScore: 100 }])
      ),
      false
    );
    const snap = resolveLearningProgress(lessons, {}, [], 1_000_000, allLessonsDone);

    expect(snap.isScriptGateActive).toBe(true);
    expect(snap.primaryAction?.kind).toBe("script_phase_exam");
    expect(snap.chapterLocks["lesson_01"]).toMatchObject({
      isLocked: true,
      reason: "script_phase_incomplete",
    });
    expect(snap.chapterLocks["lesson_01"].messageNl).toContain("Fasetoets 1");
    expect(snap.chapterLocks["lesson_01"].messageNl?.toLowerCase()).not.toContain(
      "plaatsingstoets"
    );
  });

  test("25. Shared-word overlap does not unlock upcoming chapters in current or locked phases", () => {
    const lessons24 = Array.from({ length: 24 }, (_, idx) => {
      const orderIndex = idx + 1;
      if (orderIndex <= 2) {
        return makeLesson(orderIndex, { learnedWords: 10, totalWords: 10, examPassed: true });
      }
      if (orderIndex === 3) {
        return makeLesson(orderIndex, { learnedWords: 46, totalWords: 51 });
      }
      if ([4, 5, 9, 17, 24].includes(orderIndex)) {
        return makeLesson(orderIndex, { learnedWords: 2, totalWords: 40 });
      }
      return makeLesson(orderIndex);
    });

    const snap = resolveLearningProgress(lessons24, {}, [], 1_000_000);

    expect(snap.activeLessonId).toBe("lesson_03");
    expect(snap.chapterLocks["lesson_03"].isLocked).toBe(false);
    expect(snap.chapterLocks["lesson_04"]).toMatchObject({
      isLocked: true,
      reason: "previous_chapter_incomplete",
    });
    for (const lockedId of ["lesson_05", "lesson_09", "lesson_17", "lesson_24"]) {
      expect(snap.chapterLocks[lockedId]).toMatchObject({
        isLocked: true,
        reason: "previous_phase_exam",
      });
    }
  });

  test("26. Chapter with needsRemediation stays needs_remediation even when learnedWords drops below totalWords", () => {
    const lessons = makeCourse16({
      4: {
        learnedWords: 23,
        totalWords: 24,
        needsRemediation: true,
        hasAttemptedExam: true,
        bestExamScore: 67,
      },
    });
    const lessonsPassedFirst3 = lessons.map((l) =>
      l.orderIndex <= 3
        ? makeLesson(l.orderIndex, {
            learnedWords: 10,
            totalWords: 10,
            examPassed: true,
            bestExamScore: 90,
          })
        : l
    );

    const snap = resolveLearningProgress(lessonsPassedFirst3, {}, [], 1_000_000);
    const ch4 = snap.phases[0].lessons.find((l) => l.id === "lesson_04");
    expect(ch4?.chapterState).toBe("needs_remediation");
    expect(snap.primaryAction?.kind).toBe("remediate_exam");
    if (snap.primaryAction?.kind === "remediate_exam") {
      expect(snap.primaryAction.examKey).toBe("chapter_lesson_04");
    }
  });

  test("27. Chapter with prior exam attempt stays ready_for_exam even when learnedWords drops below totalWords", () => {
    const lessons = makeCourse16({
      4: {
        learnedWords: 23,
        totalWords: 24,
        needsRemediation: false,
        hasAttemptedExam: true,
        bestExamScore: 67,
      },
    });
    const lessonsPassedFirst3 = lessons.map((l) =>
      l.orderIndex <= 3
        ? makeLesson(l.orderIndex, {
            learnedWords: 10,
            totalWords: 10,
            examPassed: true,
            bestExamScore: 90,
          })
        : l
    );

    const snap = resolveLearningProgress(lessonsPassedFirst3, {}, [], 1_000_000);
    const ch4 = snap.phases[0].lessons.find((l) => l.id === "lesson_04");
    expect(ch4?.chapterState).toBe("ready_for_exam");
    expect(snap.primaryAction?.kind).toBe("chapter_exam");
    if (snap.primaryAction?.kind === "chapter_exam") {
      expect(snap.primaryAction.examKey).toBe("chapter_lesson_04");
    }
  });

  test("28. Passed chapter stays passed and never re-locks later chapters if 2A-3 adds words (learnedWords < totalWords)", () => {
    const lessons = makeCourse16({
      1: { learnedWords: 20, totalWords: 24, examPassed: true, bestExamScore: 92 },
      2: { learnedWords: 23, totalWords: 24, examPassed: true, bestExamScore: 88 },
      3: { learnedWords: 4, totalWords: 27, examPassed: false },
    });

    const snap = resolveLearningProgress(lessons, {}, [], 1_000_000);
    const ch1 = snap.phases[0].lessons.find((l) => l.id === "lesson_01");
    const ch2 = snap.phases[0].lessons.find((l) => l.id === "lesson_02");
    expect(ch1?.chapterState).toBe("passed");
    expect(ch2?.chapterState).toBe("passed");
    expect(snap.chapterLocks["lesson_03"].isLocked).toBe(false);
  });

  test("29. Parked olafbeth-1/2 chapters never block Phase 7 exam or transition to Part 3 (order 35)", () => {
    const lessons = Array.from({ length: 35 }, (_, i) => {
      const ord = i + 1;
      const passed = ord <= 34;
      return makeLesson(ord, {
        id: ord === 35 ? "lesson_17_mazlo-l-turabdin" : `lesson_${String(ord).padStart(2, "0")}`,
        coursePart: ord <= 34 ? 1 : 2,
        learnedWords: passed ? 10 : 0,
        totalWords: 10,
        examPassed: passed,
        bestExamScore: passed ? 90 : null,
      });
    });
    const lessonsWithParked = [
      ...lessons,
      makeLesson(98, {
        id: "lesson_01_olafbeth-1",
        coursePart: 0,
        learnedWords: 0,
        totalWords: 17,
        examPassed: false,
      }),
      makeLesson(99, {
        id: "lesson_02_olafbeth-2",
        coursePart: 0,
        learnedWords: 0,
        totalWords: 31,
        examPassed: false,
      }),
    ];

    const passedThrough6: Record<string, ExamResultRow> = {};
    for (let pid = 1; pid <= 6; pid += 1) {
      passedThrough6[`phase_${pid}`] = {
        examKey: `phase_${pid}`,
        examType: "phase",
        passed: true,
        bestScore: 90,
        attempts: 1,
        needsRemediation: false,
        remediationWordIds: [],
        passedAt: 1000,
      };
    }

    const beforePhase7Exam = resolveLearningProgress(
      lessonsWithParked,
      passedThrough6,
      [],
      1_000_000
    );
    expect(beforePhase7Exam.totalChaptersCount).toBe(35);
    const phase7 = beforePhase7Exam.phases.find((p) => p.phase.id === 7);
    expect(phase7?.totalChapters).toBe(4);
    expect(phase7?.isPhaseExamReady).toBe(true);
    expect(beforePhase7Exam.chapterLocks["lesson_17_mazlo-l-turabdin"].isLocked).toBe(true);

    const afterPhase7Exam = resolveLearningProgress(
      lessonsWithParked,
      {
        ...passedThrough6,
        phase_7: {
          examKey: "phase_7",
          examType: "phase",
          passed: true,
          bestScore: 88,
          attempts: 1,
          needsRemediation: false,
          remediationWordIds: [],
          passedAt: 2000,
        },
      },
      [],
      1_000_000
    );
    expect(afterPhase7Exam.chapterLocks["lesson_17_mazlo-l-turabdin"].isLocked).toBe(false);
  });
});
