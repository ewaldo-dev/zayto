import { ExamResultRow, LessonWithProgress } from "../../../src/core/db/repositories";
import { resolveLearningProgress } from "../../../src/engine/learningProgress";
import {
  resolveScriptPhaseSummary,
  SCRIPT_LESSONS,
  ScriptPhaseSummary,
} from "../../../src/features/alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../../../src/features/alphabet/engine/scriptExamEngine";
import {
  buildCurriculumParts,
  buildLearnPathHeaderSubtitle,
  buildPartMilestoneSubtitle,
  getActiveJumpTarget,
  shouldCollapsePartByDefault,
  shouldCollapsePhaseByDefault,
} from "../../../src/features/learning-path/engine/learnPathLayoutModel";

import { useBesidePath } from "../../helpers/besidePath";

const FORBIDDEN_UI_CHARS = /[\u00B7\u2014]/;

function makeLesson(
  orderIndex: number,
  overrides: Partial<LessonWithProgress> = {}
): LessonWithProgress {
  return {
    id: `lesson_${orderIndex}`,
    slug: `les-${orderIndex}`,
    orderIndex,
    titleNl: `Les ${orderIndex}`,
    titleSuraytSerto: "ܫܠܳܡܳܐ",
    titleSuraytLat: "shlomo",
    locationTheme: "Midyat",
    coursePart: orderIndex <= 16 ? 1 : 2,
    sourceSection: orderIndex <= 16 ? `1.${orderIndex}` : `2.${orderIndex - 16}`,
    descriptionNl: "Testles",
    totalWords: 16,
    learnedWords: 0,
    knownFromEarlier: 0,
    masteredWords: 0,
    progressPercent: 0,
    examPassed: false,
    bestExamScore: null,
    needsRemediation: false,
    hasAttemptedExam: false,
    chapterState: "upcoming",
    isResumed: false,
    ...overrides,
  };
}

function makeAll24Lessons(passedUpTo: number): LessonWithProgress[] {
  return Array.from({ length: 24 }, (_, idx) => {
    const order = idx + 1;
    if (order <= passedUpTo) {
      return makeLesson(order, {
        learnedWords: 16,
        progressPercent: 100,
        examPassed: true,
        bestExamScore: 92,
        chapterState: "passed",
      });
    }
    return makeLesson(order);
  });
}

function makePassedPhaseExams(upToPhaseId: number): Record<string, ExamResultRow> {
  const results: Record<string, ExamResultRow> = {};
  for (let phaseId = 1; phaseId <= upToPhaseId; phaseId++) {
    results[`phase_${phaseId}`] = {
      examKey: `phase_${phaseId}`,
      examType: "phase",
      bestScore: 90,
      passed: true,
      attempts: 1,
      needsRemediation: false,
      remediationWordIds: [],
      passedAt: 1000,
      passedLevel: null,
    };
  }
  return results;
}

function makeScriptSummary(passed: boolean): ScriptPhaseSummary {
  const exam: ExamResultRow | null = passed
    ? {
        examKey: SCRIPT_PHASE_EXAM_KEY,
        examType: "phase",
        bestScore: 92,
        passed: true,
        attempts: 1,
        needsRemediation: false,
        remediationWordIds: [],
        passedAt: 1000,
        passedLevel: null,
      }
    : null;
  return resolveScriptPhaseSummary({}, false, exam);
}

describe("learnPathLayoutModel", () => {
  it("groups phases into Part 2 (7 phases) and Part 3 (2 phases) and marks Part 2 fully passed at chapter 34", () => {
    const script = makeScriptSummary(true);
    const lessons45 = Array.from({ length: 45 }, (_, i) => {
      const orderIndex = i + 1;
      const passed = orderIndex <= 34;
      return {
        ...makeAll24Lessons(0)[0],
        id: `lesson_${orderIndex}`,
        slug: `lesson-${orderIndex}`,
        titleNl: `Les ${orderIndex}`,
        orderIndex,
        coursePart: orderIndex <= 34 ? 1 : 2,
        learnedWords: passed ? 10 : 0,
        totalWords: 10,
        progressPercent: passed ? 100 : 0,
        examPassed: passed,
        bestExamScore: passed ? 92 : null,
        chapterState: (passed ? "passed" : "upcoming") as "passed" | "upcoming",
      };
    });
    // Parked alphabet chapters at orderIndex 98/99 must stay excluded from path totals
    const lessonsWithParked = [
      ...lessons45,
      {
        ...makeAll24Lessons(0)[0],
        id: "lesson_01_olafbeth-1",
        slug: "olafbeth-1",
        titleNl: "Bijzondere klanken",
        orderIndex: 98,
        coursePart: 0,
        learnedWords: 0,
        totalWords: 17,
        progressPercent: 0,
        examPassed: false,
        bestExamScore: null,
        chapterState: "upcoming" as const,
      },
      {
        ...makeAll24Lessons(0)[0],
        id: "lesson_02_olafbeth-2",
        slug: "olafbeth-2",
        titleNl: "Leenwoorden & uitspraak",
        orderIndex: 99,
        coursePart: 0,
        learnedWords: 0,
        totalWords: 31,
        progressPercent: 0,
        examPassed: false,
        bestExamScore: null,
        chapterState: "upcoming" as const,
      },
    ];
    const snapshot = resolveLearningProgress(
      lessonsWithParked,
      makePassedPhaseExams(7),
      [],
      Date.now(),
      script
    );

    const parts = buildCurriculumParts(snapshot);
    expect(parts).toHaveLength(2);

    const part2 = parts[0];
    const part3 = parts[1];

    expect(part2.partNumber).toBe(2);
    expect(part2.phases).toHaveLength(7);
    expect(part2.passedChapters).toBe(34);
    expect(part2.totalChapters).toBe(34);
    expect(part2.passedPhaseExams).toBe(7);
    expect(part2.totalPhaseExams).toBe(7);
    expect(part2.isFullyPassed).toBe(true);
    expect(part2.hasActiveTarget).toBe(false);
    expect(part2.averageScore).toBe(92);
    expect(shouldCollapsePartByDefault(part2)).toBe(true);

    expect(part3.partNumber).toBe(3);
    expect(part3.phases).toHaveLength(2);
    expect(part3.totalChapters).toBe(11);
    expect(part3.isFullyPassed).toBe(false);
    expect(part3.isUnlocked).toBe(true);
    expect(part3.hasActiveTarget).toBe(true);
    expect(shouldCollapsePartByDefault(part3)).toBe(false);

    const milestone = buildPartMilestoneSubtitle(part2);
    expect(milestone).toBe("34/34 hoofdstukken, gem. 92%");
    expect(milestone).not.toMatch(FORBIDDEN_UI_CHARS);
  });

  it("does not collapse Part 2 if Fasetoets 5 is still pending", () => {
    const script = makeScriptSummary(true);
    const snapshot = resolveLearningProgress(
      makeAll24Lessons(16),
      makePassedPhaseExams(3),
      [],
      Date.now(),
      script
    );

    const parts = buildCurriculumParts(snapshot);
    const part2 = parts[0];
    expect(part2.isFullyPassed).toBe(false);
    expect(part2.hasActiveTarget).toBe(true);
    expect(shouldCollapsePartByDefault(part2)).toBe(false);

    // Phases 1..3 inside Part 2 should collapse, but phase 4 (with active phase exam) stays open
    expect(
      shouldCollapsePhaseByDefault(
        part2.phases[0],
        snapshot.activeLessonId,
        snapshot.activePhaseExamKey
      )
    ).toBe(true);
    expect(
      shouldCollapsePhaseByDefault(
        part2.phases[3],
        snapshot.activeLessonId,
        snapshot.activePhaseExamKey
      )
    ).toBe(false);
  });

  it("collapses completed phases inside an active part while keeping the active phase expanded", () => {
    const script = makeScriptSummary(true);
    const snapshot = resolveLearningProgress(
      makeAll24Lessons(9),
      makePassedPhaseExams(2),
      [],
      Date.now(),
      script
    );

    const parts = buildCurriculumParts(snapshot);
    const part2 = parts[0];
    expect(shouldCollapsePartByDefault(part2)).toBe(false);

    // Phase 1 and Phase 2 are passed -> collapsed
    expect(
      shouldCollapsePhaseByDefault(
        part2.phases[0],
        snapshot.activeLessonId,
        snapshot.activePhaseExamKey
      )
    ).toBe(true);
    expect(
      shouldCollapsePhaseByDefault(
        part2.phases[1],
        snapshot.activeLessonId,
        snapshot.activePhaseExamKey
      )
    ).toBe(true);
    // Phase 3 contains active chapter 10 -> expanded
    expect(
      shouldCollapsePhaseByDefault(
        part2.phases[2],
        snapshot.activeLessonId,
        snapshot.activePhaseExamKey
      )
    ).toBe(false);
  });

  it("builds concise non-redundant Dutch header subtitles without forbidden punctuation", () => {
    // Stage 1: Script gate active
    const scriptIncomplete = makeScriptSummary(false);
    const snap1 = resolveLearningProgress(
      makeAll24Lessons(0),
      {},
      [],
      Date.now(),
      scriptIncomplete
    );
    const sub1 = buildLearnPathHeaderSubtitle(snap1, scriptIncomplete);
    expect(sub1).toContain("Deel 1:");
    expect(sub1).not.toMatch(FORBIDDEN_UI_CHARS);

    // Stage 2: Part 1 passed, in Part 2
    const scriptPassed = makeScriptSummary(true);
    const snap2 = resolveLearningProgress(
      makeAll24Lessons(4),
      makePassedPhaseExams(1),
      [],
      Date.now(),
      scriptPassed
    );
    const sub2 = buildLearnPathHeaderSubtitle(snap2, scriptPassed);
    expect(sub2).toBe("4 van 24 hoofdstukken behaald");
    expect(sub2).not.toMatch(FORBIDDEN_UI_CHARS);

    // Stage 3: Part 1 and Part 2 passed, in Part 3
    const snap3 = resolveLearningProgress(
      makeAll24Lessons(16),
      makePassedPhaseExams(4),
      [],
      Date.now(),
      scriptPassed
    );
    const sub3 = buildLearnPathHeaderSubtitle(snap3, scriptPassed);
    expect(sub3).toBe("16 van 24 hoofdstukken behaald");
    expect(sub3).not.toMatch(FORBIDDEN_UI_CHARS);
  });

  it("resolves concise jump target labels for script, chapters, phase exams, and completed courses", () => {
    const scriptIncomplete = makeScriptSummary(false);
    const snapScriptLesson = resolveLearningProgress(
      makeAll24Lessons(0),
      {},
      [],
      Date.now(),
      scriptIncomplete
    );
    expect(getActiveJumpTarget(snapScriptLesson, scriptIncomplete)).toEqual({
      targetKey: "script_01_letters_a",
      labelNl: "Naar schriftles S1",
    });

    const scriptLessonsDone = resolveScriptPhaseSummary(
      {
        script_01_letters_a: { status: "completed", bestScore: 90 },
        script_02_letters_b: { status: "completed", bestScore: 90 },
        script_03_letters_c: { status: "completed", bestScore: 90 },
        script_04_joining_forms: { status: "completed", bestScore: 90 },
        script_04_forms_begadkefat: { status: "completed", bestScore: 90 },
        script_05_vowels_zowe: { status: "completed", bestScore: 90 },
      },
      false,
      null
    );
    const snapScriptExam = resolveLearningProgress(
      makeAll24Lessons(0),
      {},
      [],
      Date.now(),
      scriptLessonsDone
    );
    expect(getActiveJumpTarget(snapScriptExam, scriptLessonsDone)).toEqual({
      targetKey: SCRIPT_PHASE_EXAM_KEY,
      labelNl: "Naar Fasetoets 1",
    });

    const scriptPassed = makeScriptSummary(true);

    // Active chapter 17
    const snapChapter = resolveLearningProgress(
      makeAll24Lessons(16),
      makePassedPhaseExams(3),
      [],
      Date.now(),
      scriptPassed
    );
    const jumpChapter = getActiveJumpTarget(snapChapter, scriptPassed);
    expect(jumpChapter).toEqual({
      targetKey: "lesson_17",
      labelNl: "Naar hoofdstuk 17",
    });

    // Active phase exam 5 (phase id 4 -> display 5)
    const snapPhaseExam = resolveLearningProgress(
      makeAll24Lessons(19),
      makePassedPhaseExams(3),
      [],
      Date.now(),
      scriptPassed
    );
    const jumpPhaseExam = getActiveJumpTarget(snapPhaseExam, scriptPassed);
    expect(jumpPhaseExam).toEqual({
      targetKey: "phase_4",
      labelNl: "Naar Fasetoets 5",
    });

    // Completed course -> null
    const snapDone = resolveLearningProgress(
      makeAll24Lessons(24),
      makePassedPhaseExams(6),
      [],
      Date.now(),
      scriptPassed
    );
    expect(getActiveJumpTarget(snapDone, scriptPassed)).toBeNull();
  });

  describe("beside the conversations", () => {
    beforeEach(() => useBesidePath());
    afterEach(() => jest.restoreAllMocks());
    const scriptWith = (count: number) =>
      resolveScriptPhaseSummary(
        Object.fromEntries(
          SCRIPT_LESSONS.slice(0, count).map(({ id }) => [
            id,
            { status: "completed", bestScore: 90, updatedAt: 1 },
          ])
        ),
        false
      );
    const chapters = Array.from({ length: 6 }, (_, idx) => makeLesson(idx + 1));

    it("counts script lessons in the header while the script is the main step", () => {
      const script = scriptWith(2);
      const subtitleFor = (goal: "speak" | "read_write") =>
        buildLearnPathHeaderSubtitle(
          resolveLearningProgress(chapters, {}, [], 0, script, goal),
          script
        );
      expect(subtitleFor("read_write")).toBe("2/6 schriftlessen voor de schrifttoets");
      expect(subtitleFor("speak")).toBe("0 van 6 hoofdstukken behaald");
    });

    it("jumps to a script exam that is half done", () => {
      const script = scriptWith(6);
      const session = {
        examKey: SCRIPT_PHASE_EXAM_KEY,
        examType: "phase" as const,
        currentIndex: 2,
        totalQuestions: 20,
        leaveWarnings: 0,
        startedAt: 0,
        timeLimitSec: 600,
        status: "in_progress" as const,
      };
      const progress = resolveLearningProgress(chapters, {}, [session], 0, script, "speak");
      expect(getActiveJumpTarget(progress, script)).toEqual({
        targetKey: SCRIPT_PHASE_EXAM_KEY,
        labelNl: "Naar de schrifttoets",
      });
    });
  });

  describe("open exams keep an active target on the path", () => {
    const NOW_MS = 1_000_000;
    const openExam = (examKey: string, timeLimitSec: number) => ({
      examKey,
      examType: examKey.startsWith("chapter_") ? ("chapter" as const) : ("phase" as const),
      currentIndex: 2,
      totalQuestions: 12,
      leaveWarnings: 0,
      startedAt: NOW_MS - 60_000,
      timeLimitSec,
      status: "in_progress" as const,
    });
    const lessonsDone = resolveScriptPhaseSummary(
      Object.fromEntries(
        SCRIPT_LESSONS.map(({ id }) => [id, { status: "completed", bestScore: 90, updatedAt: 1 }])
      ),
      false
    );
    const scriptPassed = resolveScriptPhaseSummary({}, true);

    test.each([
      ["resume_exam", 600],
      ["expired_exam", 30],
    ])("%s marks the card of its own exam", (kind, timeLimitSec) => {
      const resolve = (examKey: string, script: ScriptPhaseSummary, passedUpTo: number) =>
        resolveLearningProgress(
          makeAll24Lessons(passedUpTo),
          {},
          [openExam(examKey, timeLimitSec)],
          NOW_MS,
          script
        );

      const chapter = resolve("chapter_lesson_2", scriptPassed, 1);
      expect(chapter.primaryAction?.kind).toBe(kind);
      expect(chapter.activeLessonId).toBe("lesson_2");
      expect(resolve("phase_1", scriptPassed, 1).activePhaseExamKey).toBe("phase_1");
      expect(resolve(SCRIPT_PHASE_EXAM_KEY, lessonsDone, 0).activePhaseExamKey).toBe(
        SCRIPT_PHASE_EXAM_KEY
      );
    });

    test("an early Fasetoets 1 leaves the open script lesson as the active card", () => {
      const progress = resolveLearningProgress(
        makeAll24Lessons(0),
        {},
        [openExam(SCRIPT_PHASE_EXAM_KEY, 600)],
        NOW_MS,
        resolveScriptPhaseSummary({}, false)
      );
      expect(progress.activePhaseExamKey).toBeNull();
      expect(getActiveJumpTarget(progress, resolveScriptPhaseSummary({}, false))?.targetKey).toBe(
        SCRIPT_LESSONS[0].id
      );
    });
  });
});
