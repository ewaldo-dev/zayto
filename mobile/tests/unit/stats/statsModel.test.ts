import {
  ExamResultRow,
  HeatmapDayCell,
  ScriptMasteryBreakdown,
  VocabularyBreakdown,
} from "../../../src/core/db/repositories";
import { LearningProgressSnapshot } from "../../../src/engine/learningProgress";
import { getLearningPath } from "../../../src/engine/learningPathMeta";
import { LEVEL_TIERS } from "../../../src/engine/levels";
import { ScriptPhaseSummary } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../../../src/features/alphabet/engine/scriptExamEngine";
import {
  buildInkMosaicGroups,
  buildPassportStages,
  formatRankTitle,
  formatStudyMinutes,
  formatWeakItemsButtonLabel,
  resolvePhaseAwareLearnedKpi,
  summarizeWeekActivity,
} from "../../../src/features/stats/model/statsModel";

const LEARNING_PHASES = getLearningPath().phases;

function makeScriptMastery(): ScriptMasteryBreakdown {
  const weakItem = {
    id: "letter_zayin_zh",
    kind: "variant" as const,
    serto: "ܙ̃",
    sound: "ž",
    nameLat: "Zayn",
    status: "learning" as const,
    isLearned: true,
    totalReviews: 4,
    totalCorrect: 2,
  };
  return {
    baseLetters: { learned: 8, mastered: 2, total: 22 },
    variants: { learned: 8, mastered: 1, total: 9 },
    vowels: { learned: 4, mastered: 0, total: 7 },
    totalItems: 38,
    learnedTotal: 20,
    masteredTotal: 3,
    weakItems: [weakItem],
    allItems: [
      {
        id: "letter_olaf",
        kind: "base_letter",
        serto: "ܐ",
        sound: "a",
        nameLat: "Olaf",
        status: "mastered",
        isLearned: true,
        totalReviews: 8,
        totalCorrect: 8,
      },
      weakItem,
      {
        id: "vowel_pthoho",
        kind: "vowel",
        serto: "ܰ",
        sound: "a",
        nameLat: "Pthoho",
        status: "new",
        isLearned: false,
        totalReviews: 0,
        totalCorrect: 0,
      },
    ],
  };
}

function makeBreakdown(overrides: Partial<VocabularyBreakdown> = {}): VocabularyBreakdown {
  return {
    total: 0,
    newCount: 0,
    learningCount: 0,
    reviewCount: 0,
    almostMasteredCount: 0,
    masteredCount: 0,
    dueNowCount: 0,
    ...overrides,
  };
}

function makeScriptPhase(passed: boolean): ScriptPhaseSummary {
  return {
    lessons: [],
    completedCount: passed ? 6 : 3,
    totalCount: 6,
    isCompleted: passed,
    isSkipped: false,
    phaseExamKey: SCRIPT_PHASE_EXAM_KEY,
    phaseExamPassed: passed,
    phaseExamNeedsRemediation: false,
    phaseExamBestScore: passed ? 92 : null,
    phaseExamPassedLevel: null,
    isPhaseExamReady: false,
    isPhaseFullyPassed: passed,
    isPhaseExamEarly: !passed,
    activeLesson: null,
    nextRound: null,
  };
}

function makeProgress(isScriptGateActive: boolean): LearningProgressSnapshot {
  const phase1Summary = {
    phase: LEARNING_PHASES[0],
    lessons: [],
    passedChapters: 0,
    skippedChapters: 0,
    resumedChapters: 0,
    totalChapters: 4,
    allChaptersPassed: false,
    phaseExamKey: "phase_1",
    phaseExamPassed: false,
    phaseExamNeedsRemediation: false,
    phaseExamBestScore: null,
    phaseExamPassedLevel: null,
    isPhaseExamReady: false,
    isPhaseExamEarly: false,
    isPhaseUnlocked: !isScriptGateActive,
    isPhaseExamUnlocked: false,
    phaseExamLockMessageNl: null,
  };
  return {
    phases: [phase1Summary],
    currentPhase: phase1Summary,
    passedChaptersCount: 0,
    totalChaptersCount: 4,
    passedPhasesCount: 0,
    totalPhasesCount: 1,
    pendingChapterExamsCount: 0,
    pendingExamsCount: 0,
    chapterLocks: {},
    activeLessonId: null,
    activePhaseExamKey: null,
    openPhaseExam: null,
    primaryAction: null,
    scriptPhase: makeScriptPhase(!isScriptGateActive),
    isScriptGateActive,
  };
}

describe("statsModel", () => {
  test("formats rank title without middle dot and weak-item CTA dynamically", () => {
    expect(formatRankTitle(LEVEL_TIERS[0])).toBe("Yolufo: Leerling");
    expect(formatRankTitle(LEVEL_TIERS[0])).not.toContain("\u00B7");
    expect(formatWeakItemsButtonLabel(1)).toBe("Oefen 1 teken");
    expect(formatWeakItemsButtonLabel(4)).toBe("Oefen 4 tekens");
    expect(formatStudyMinutes(0)).toBe("0 min");
    expect(formatStudyMinutes(35)).toBe("< 1 min");
    expect(formatStudyMinutes(540)).toBe("9 min");
  });

  test("resolves phase-aware learned KPI (script items in Part 1, words in Part 2+)", () => {
    const mastery = makeScriptMastery();
    const part1Kpi = resolvePhaseAwareLearnedKpi(makeProgress(true), mastery, makeBreakdown());
    expect(part1Kpi).toEqual({
      shortLabelNl: "20/38 tekens geleerd",
      valueLabel: "20/38",
      captionNl: "Tekens geleerd",
    });

    const part2Kpi = resolvePhaseAwareLearnedKpi(
      makeProgress(false),
      mastery,
      makeBreakdown({
        learningCount: 4,
        reviewCount: 3,
        almostMasteredCount: 1,
        masteredCount: 2,
        total: 10,
      })
    );
    expect(part2Kpi).toEqual({
      shortLabelNl: "10 woorden geleerd",
      valueLabel: "10",
      captionNl: "Woorden geleerd",
    });

    const placementKpi = resolvePhaseAwareLearnedKpi(makeProgress(false), mastery, makeBreakdown());
    expect(placementKpi).toEqual({
      shortLabelNl: "0 woorden geleerd",
      valueLabel: "0",
      captionNl: "Woorden geleerd",
    });
  });

  test("shows Schrift aangetoond with score stamp for placement and learned count for the regular route", () => {
    const examResults: Record<string, ExamResultRow> = {
      [SCRIPT_PHASE_EXAM_KEY]: {
        examKey: SCRIPT_PHASE_EXAM_KEY,
        examType: "script_phase",
        passed: true,
        bestScore: 92,
        attempts: 1,
        needsRemediation: false,
        remediationWordIds: [],
        passedAt: new Date(2023, 10, 14, 12).getTime(),
        passedLevel: null,
      },
    };
    const skippedStages = buildPassportStages(
      makeProgress(false),
      { ...makeScriptPhase(true), isSkipped: true },
      makeScriptMastery(),
      examResults
    );
    expect(skippedStages[0].summaryMetaNl).toBe("Aangetoond op 14 nov 2023");
    expect(skippedStages[0].stampLabelNl).toBe("92%");
    expect(skippedStages[0].scriptShortcutIntroNl).toBe(
      "Je hebt Fasetoets 1 gehaald zonder alle schriftlessen te doen."
    );

    const [withoutResult] = buildPassportStages(
      makeProgress(false),
      { ...makeScriptPhase(false), isPhaseFullyPassed: true, isSkipped: true },
      makeScriptMastery(),
      {}
    );
    expect(withoutResult.scriptShortcutIntroNl).toBe("Je hebt het schrift overgeslagen.");
    expect(withoutResult.summaryMetaNl).toBe("Schrift overgeslagen");
    expect(withoutResult.stampLabelNl).toBe("Overgeslagen");

    const learnedMastery = {
      ...makeScriptMastery(),
      learnedTotal: 38,
      masteredTotal: 0,
    };
    const regularStages = buildPassportStages(
      makeProgress(false),
      makeScriptPhase(true),
      learnedMastery,
      {
        ...examResults,
        [SCRIPT_PHASE_EXAM_KEY]: { ...examResults[SCRIPT_PHASE_EXAM_KEY], bestScore: 95 },
      }
    );
    expect(regularStages[0].summaryMetaNl).toBe("Behaald op 14 nov 2023");
    expect(regularStages[0].stampLabelNl).toBe("95%");
    expect(regularStages[0].scriptShortcutIntroNl).toBeUndefined();
  });

  test("a phase passed with skipped chapters names them instead of a bare fraction", () => {
    const progress = makeProgress(false);
    const skippedPhase = {
      ...progress.phases[0],
      passedChapters: 1,
      skippedChapters: 3,
      phaseExamPassed: true,
      phaseExamBestScore: 85,
      phaseExamPassedLevel: null,
    };
    const stages = buildPassportStages(
      { ...progress, phases: [skippedPhase] },
      makeScriptPhase(true),
      makeScriptMastery(),
      {}
    );
    expect(stages[1].summaryMetaNl).toBe("1 gehaald, 3 overgeslagen");
    expect(stages[1].stampLabelNl).toBe("85%");
  });

  test.each([null, 0, NaN])("keeps the counts when the exam date is %p", (passedAt) => {
    const exam: ExamResultRow = {
      examKey: SCRIPT_PHASE_EXAM_KEY,
      examType: "phase",
      passed: true,
      bestScore: 92,
      attempts: 1,
      needsRemediation: false,
      remediationWordIds: [],
      passedAt,
      passedLevel: null,
    };
    const examResults = { [SCRIPT_PHASE_EXAM_KEY]: exam };
    const mastery = makeScriptMastery();
    const [regular] = buildPassportStages(
      makeProgress(false),
      makeScriptPhase(true),
      mastery,
      examResults
    );
    const [placement] = buildPassportStages(
      makeProgress(false),
      { ...makeScriptPhase(true), isSkipped: true },
      mastery,
      examResults
    );
    expect(regular.summaryMetaNl).toBe("20/38 tekens geleerd");
    expect(placement.summaryMetaNl).toBe("Schrift aangetoond");
    expect(regular.stampLabelNl).toBe("92%");
  });

  test("dates a passed phase and marks the active chapter only in the active phase", () => {
    const progress = { ...makeProgress(false), activeLessonId: "lesson_03_slomo" };
    const [, activePhase] = buildPassportStages(
      progress,
      makeScriptPhase(true),
      makeScriptMastery(),
      {}
    );
    expect(activePhase.summaryMetaNl).toBe("0/4 hoofdstukken");
    expect(activePhase.activeLessonId).toBe("lesson_03_slomo");

    const passedPhase = { ...progress.phases[0], phaseExamPassed: true, phaseExamBestScore: 95 };
    const [, passed] = buildPassportStages(
      { ...progress, phases: [passedPhase], currentPhase: null },
      makeScriptPhase(true),
      makeScriptMastery(),
      {
        phase_1: {
          examKey: "phase_1",
          examType: "phase",
          passed: true,
          bestScore: 95,
          attempts: 2,
          needsRemediation: false,
          remediationWordIds: [],
          passedAt: new Date(2026, 11, 14, 12).getTime(),
          passedLevel: null,
        },
      }
    );
    expect(passed.summaryMetaNl).toBe("Behaald op 14 dec 2026");
    expect(passed.stampLabelNl).toBe("95%");
    expect(passed.activeLessonId).toBeNull();
  });

  test("builds passport stages with only active phase expanded and completed Part 1 stamped", () => {
    const mastery = makeScriptMastery();

    const part1Stages = buildPassportStages(
      makeProgress(true),
      makeScriptPhase(false),
      mastery,
      {}
    );
    expect(part1Stages[0].status).toBe("active");
    expect(part1Stages[0].defaultExpanded).toBe(true);
    expect(part1Stages[1].status).toBe("upcoming");
    expect(part1Stages[1].defaultExpanded).toBe(false);

    const examResults: Record<string, ExamResultRow> = {
      [SCRIPT_PHASE_EXAM_KEY]: {
        examKey: SCRIPT_PHASE_EXAM_KEY,
        examType: "phase",
        passed: true,
        bestScore: 92,
        attempts: 1,
        needsRemediation: false,
        remediationWordIds: [],
        passedAt: 1700000000000,
        passedLevel: null,
      },
    };
    const part2Stages = buildPassportStages(
      makeProgress(false),
      makeScriptPhase(true),
      mastery,
      examResults
    );
    expect(part2Stages[0].status).toBe("completed");
    expect(part2Stages[0].defaultExpanded).toBe(false);
    expect(part2Stages[0].stampLabelNl).toBe("92%");
    expect(part2Stages[1].status).toBe("active");
    expect(part2Stages[1].defaultExpanded).toBe(true);
    expect(part2Stages[1].showVocabOverview).toBe(true);

    // When all phases are completed, keep vocabulary overview visible on the final phase
    const completedProgress = makeProgress(false);
    completedProgress.phases[0].phaseExamPassed = true;
    completedProgress.phases[0].phaseExamBestScore = 95;
    completedProgress.currentPhase = null;
    const allDoneStages = buildPassportStages(
      completedProgress,
      makeScriptPhase(true),
      mastery,
      examResults
    );
    expect(allDoneStages[1].status).toBe("completed");
    expect(allDoneStages[1].showVocabOverview).toBe(true);
    expect(allDoneStages[1].defaultExpanded).toBe(true);
  });

  test("builds jargon-free ink mosaic groups and marks weak attention items", () => {
    const groups = buildInkMosaicGroups(makeScriptMastery());
    expect(groups.map((g) => g.labelNl)).toEqual(["Letters", "Varianten", "Klinkers"]);
    expect(groups[0].items[0].inkState).toBe("mastered");
    expect(groups[1].items[0].needsAttention).toBe(true);
    expect(groups[2].items[0].inkState).toBe("new");
  });

  test("summarizes weekly activity and defaults selection to today", () => {
    const cells: HeatmapDayCell[] = [
      { dateIso: "2026-12-08", studySeconds: 0, reviewsCompleted: 0, xpEarned: 0, intensity: 0 },
      {
        dateIso: "2026-12-09",
        studySeconds: 180,
        reviewsCompleted: 10,
        xpEarned: 80,
        intensity: 2,
      },
      {
        dateIso: "2026-12-10",
        studySeconds: 300,
        reviewsCompleted: 20,
        xpEarned: 164,
        intensity: 3,
      },
    ];
    const summary = summarizeWeekActivity(cells);
    expect(summary).toEqual({
      totalXp: 244,
      totalStudySeconds: 480,
      activeDays: 2,
      defaultSelectedIndex: 2,
    });
  });
});
