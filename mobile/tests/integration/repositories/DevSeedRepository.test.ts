import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import * as progressBackupStorage from "../../../src/core/backup/progressBackupStorage";
import {
  AnalyticsRepository,
  ChapterStoryRepository,
  ExamRepository,
  LessonRepository,
  StudyContentRepository,
  UserPreferencesRepository,
} from "../../../src/core/db/repositories";
import { DevSeedRepository } from "../../../src/dev/DevSeedRepository";
import {
  ONBOARDING_PREFS_META_KEY,
  USER_PREFERENCES_META_KEY,
} from "../../../src/core/preferences/userPreferencesModel";
import {
  alphabetLetters,
  alphabetVowels,
  appMeta,
  dailyActivity,
  lessons,
  lessonWords,
  speakingProgress,
  srsCards,
  srsReviewLogs,
  studyMilestones,
  words,
} from "../../../src/db/schema";
import {
  computeProfileFingerprint,
  resolveDevExperienceConfig,
} from "../../../src/dev/devConfigResolver";
import { buildReviewStepForCard } from "../../../src/engine/lessonStepSequencer";
import { resolveLearningProgress } from "../../../src/engine/learningProgress";
import { getLevelProgress, totalXpForLevel } from "../../../src/engine/levels";
import { resolveScriptPhaseSummary } from "../../../src/features/alphabet/engine/scriptCurriculum";
import {
  SCRIPT_PHASE_EXAM_KEY,
  SCRIPT_VARIANT_ORDERS,
} from "../../../src/features/alphabet/engine/scriptExamEngine";
import {
  getChapterStoryById,
  resolveChapterStoryStatus,
} from "../../../src/features/chapter-story/model/chapterStoryModel";

function seedSampleAlphabet(db: any) {
  for (let order = 1; order <= 31; order++) {
    db.insert(alphabetLetters)
      .values({
        id: `letter_${String(order).padStart(2, "0")}`,
        orderSyriac: order,
        orderLatin: order,
        nameLat: `Letter ${order}`,
        latinChar: `c${order}`,
        latinUpper: `C${order}`,
        phoneticValue: `c${order}`,
        sertoIsolated: "ܐ",
        isVariant: SCRIPT_VARIANT_ORDERS.has(order) ? 1 : 0,
      })
      .run();
  }

  for (let idx = 1; idx <= 7; idx++) {
    db.insert(alphabetVowels)
      .values({
        id: `vowel_surayt_${idx}`,
        orderIndex: idx,
        system: "surayt",
        nameLat: `Vowel ${idx}`,
        latinValue: `v${idx}`,
        symbolSerto: "ܰ",
      })
      .run();
  }
}

function seedSampleCurriculum(db: any) {
  // Seed 6 lessons (Phase 1: orders 1..4, Phase 2: orders 5..6) with 4 words each
  for (let order = 1; order <= 6; order++) {
    const lessonId = `lesson_${String(order).padStart(2, "0")}`;
    db.insert(lessons)
      .values({
        id: lessonId,
        slug: lessonId,
        titleNl: `Les ${order}`,
        titleSuraytLat: `Darso ${order}`,
        titleSuraytSerto: "ܕܰܪܣܐ",
        locationTheme: "Tur Abdin",
        orderIndex: order,
        coursePart: 1,
        sourceSection: `1.${order}`,
        descriptionNl: `Beschrijving ${order}`,
      })
      .run();

    for (let w = 1; w <= 4; w++) {
      db.insert(words)
        .values({
          id: `${lessonId}_w${w}`,
          lessonId,
          suraytLat: `word_${order}_${w}`,
          suraytLatSearch: `word_${order}_${w}`,
          suraytSerto: "ܫܠܳܡܐ",
          suraytSertoUnvocalized: "ܫܠܡܐ",
          partOfSpeech: "noun",
          translationNl: `woord ${order}-${w}`,
          translationEn: `word ${order}-${w}`,
          translationDe: `Wort ${order}-${w}`,
          category: "alledaags",
        })
        .run();
    }
  }
}

describe("DevSeedRepository (in-memory sql.js)", () => {
  test("seeds all chapter states, phase exams, script lessons, and exact XP/level/streak without mutating curriculum", async () => {
    const { db } = await createTestDrizzleDb();
    seedSampleCurriculum(db);

    const devRepo = new DevSeedRepository(db as any);
    const lessonRepo = new LessonRepository(db as any);
    const examRepo = new ExamRepository(db as any);
    const studyRepo = new StudyContentRepository(db as any);

    const profile = resolveDevExperienceConfig(
      {
        enabled: true,
        level: 7,
        todayXp: 50,
        streakDays: 6,
        scriptPhase: { completedCount: 4 },
        chapters: {
          1: "mastered",
          2: "passed",
          3: "passed",
          4: "passed",
          5: "needs_remediation",
          6: "in_progress",
        },
        passedPhaseExams: [1],
      },
      {}
    );
    const fingerprint = computeProfileFingerprint(profile);
    const fixedDate = new Date(2026, 11, 1);

    expect(devRepo.shouldApplyProfile(fingerprint, "on_change")).toBe(true);
    const summary = devRepo.applyProfile(profile, fingerprint, fixedDate);
    expect(summary.applied).toBe(true);
    expect(devRepo.shouldApplyProfile(fingerprint, "on_change")).toBe(false);
    expect(devRepo.shouldApplyProfile(fingerprint, "always")).toBe(true);

    // 1. Static curriculum tables must remain intact
    expect(db.select().from(lessons).all()).toHaveLength(6);
    expect(db.select().from(words).all()).toHaveLength(24);

    // 2. Script milestones
    const scriptSummary = resolveScriptPhaseSummary(
      studyRepo.getScriptLessonProgress(),
      studyRepo.isScriptPhaseSkipped()
    );
    expect(scriptSummary.completedCount).toBe(4);
    expect(scriptSummary.isSkipped).toBe(false);

    // 3. Chapter states & learning progress integration
    const allLessons = lessonRepo.getAllWithProgress();
    const byOrder = new Map(allLessons.map((l) => [l.orderIndex, l]));

    expect(byOrder.get(1)?.chapterState).toBe("passed");
    expect(byOrder.get(1)?.masteredWords).toBe(4);
    expect(byOrder.get(2)?.chapterState).toBe("passed");
    expect(byOrder.get(5)?.chapterState).toBe("needs_remediation");
    expect(byOrder.get(6)?.chapterState).toBe("in_progress");
    expect(byOrder.get(6)?.learnedWords).toBe(2);

    // Mastered words satisfy the >= 3 passed SkillPillar channels gate
    const masteredLogs = db
      .select()
      .from(srsReviewLogs)
      .all()
      .filter((r) => r.itemId === "lesson_01_w1" && r.isCorrect === 1);
    const uniquePillars = new Set(masteredLogs.map((r) => r.skillPillar));
    expect(uniquePillars.size).toBeGreaterThanOrEqual(3);

    // Phase 1 exam passed -> Phase 2 unlocked
    const snapshot = resolveLearningProgress(
      allLessons,
      examRepo.getAllResults(),
      examRepo.getActiveSessionSummaries()
    );
    expect(snapshot.passedPhasesCount).toBe(1);
    expect(snapshot.phases[0].phaseExamPassed).toBe(true);
    expect(snapshot.phases[1].isPhaseUnlocked).toBe(true);

    // 4. Daily activity reconstructs exact totalXp, todayXp, level, and streak days
    const activityRows = db.select().from(dailyActivity).all();
    expect(activityRows).toHaveLength(6);
    const summedXp = activityRows.reduce((acc, r) => acc + r.xpEarned, 0);
    expect(summedXp).toBe(totalXpForLevel(7));
    expect(getLevelProgress(summedXp).level).toBe(7);

    const todayRow = activityRows.find((r) => r.dateIso === "2026-12-01");
    expect(todayRow?.xpEarned).toBe(50);
  });

  test("fresh preset clears previous progress completely", async () => {
    const { db } = await createTestDrizzleDb();
    seedSampleCurriculum(db);

    const devRepo = new DevSeedRepository(db as any);

    const seeded = resolveDevExperienceConfig({ enabled: true, preset: "phase_1_done" }, {});
    devRepo.applyProfile(seeded, computeProfileFingerprint(seeded));
    expect(db.select().from(srsCards).all().length).toBeGreaterThan(0);

    const fresh = resolveDevExperienceConfig({ enabled: true, preset: "fresh" }, {});
    devRepo.applyProfile(fresh, computeProfileFingerprint(fresh));
    expect(db.select().from(srsCards).all()).toHaveLength(0);
    expect(db.select().from(srsReviewLogs).all()).toHaveLength(0);
    expect(db.select().from(dailyActivity).all()).toHaveLength(0);
  });

  test("seeds alphabet SRS cards and Fasetoets 1 (phase_script) consistently across script presets", async () => {
    const { db } = await createTestDrizzleDb();
    seedSampleCurriculum(db);
    seedSampleAlphabet(db);

    const devRepo = new DevSeedRepository(db as any);
    const lessonRepo = new LessonRepository(db as any);
    const examRepo = new ExamRepository(db as any);
    const studyRepo = new StudyContentRepository(db as any);
    const analyticsRepo = new AnalyticsRepository(db as any);

    const inspectState = () => {
      const examResults = examRepo.getAllResults();
      const scriptSummary = resolveScriptPhaseSummary(
        studyRepo.getScriptLessonProgress(),
        studyRepo.isScriptPhaseSkipped(),
        examResults[SCRIPT_PHASE_EXAM_KEY] ?? null
      );
      const progress = resolveLearningProgress(
        lessonRepo.getAllWithProgress(),
        examResults,
        examRepo.getActiveSessionSummaries(),
        Date.now(),
        scriptSummary
      );
      const breakdown = analyticsRepo.getScriptMasteryBreakdown();
      return { examResults, scriptSummary, progress, breakdown };
    };

    // 1. beginner: 2/6 script lessons, 15 base letters learned, Part 2 locked
    const beginner = resolveDevExperienceConfig({ enabled: true, preset: "beginner" }, {});
    devRepo.applyProfile(beginner, computeProfileFingerprint(beginner));
    const beginnerState = inspectState();
    expect(beginnerState.scriptSummary.completedCount).toBe(2);
    expect(beginnerState.scriptSummary.phaseExamPassed).toBe(false);
    expect(beginnerState.progress.isScriptGateActive).toBe(true);
    expect(beginnerState.progress.chapterLocks["lesson_01"]?.reason).toBe(
      "script_phase_incomplete"
    );
    expect(beginnerState.progress.primaryAction?.kind).toBe("script_lesson");
    expect(beginnerState.breakdown.baseLetters.learned).toBe(15);
    expect(beginnerState.breakdown.variants.learned).toBe(0);
    expect(beginnerState.breakdown.vowels.learned).toBe(0);

    // 2. script_exam_ready: 6/6 lessons done, Fasetoets 1 ready, Chapter 1 still gated
    const examReady = resolveDevExperienceConfig(
      { enabled: true, preset: "script_exam_ready" },
      {}
    );
    devRepo.applyProfile(examReady, computeProfileFingerprint(examReady));
    const readyState = inspectState();
    expect(readyState.scriptSummary.completedCount).toBe(6);
    expect(readyState.scriptSummary.isPhaseExamReady).toBe(true);
    expect(readyState.progress.isScriptGateActive).toBe(true);
    expect(readyState.progress.primaryAction?.kind).toBe("script_phase_exam");
    expect(readyState.breakdown.baseLetters.learned).toBe(22);
    expect(readyState.breakdown.variants.learned).toBe(9);
    expect(readyState.breakdown.vowels.learned).toBe(7);

    // 3. script_remediation: Fasetoets 1 failed with 5 remediation script IDs and weak items
    const remediation = resolveDevExperienceConfig(
      { enabled: true, preset: "script_remediation" },
      {}
    );
    devRepo.applyProfile(remediation, computeProfileFingerprint(remediation));
    const remediationState = inspectState();
    expect(remediationState.scriptSummary.phaseExamNeedsRemediation).toBe(true);
    expect(remediationState.progress.primaryAction?.kind).toBe("script_phase_exam");
    const phaseScriptRow = remediationState.examResults[SCRIPT_PHASE_EXAM_KEY];
    expect(phaseScriptRow?.examType).toBe("script_phase");
    expect(phaseScriptRow?.remediationWordIds).toHaveLength(5);
    expect(remediationState.breakdown.weakItems.length).toBeGreaterThanOrEqual(5);

    // 4. script_done: Fasetoets 1 passed, script gate lifted, Chapter 1 unlocked
    const scriptDone = resolveDevExperienceConfig({ enabled: true, preset: "script_done" }, {});
    devRepo.applyProfile(scriptDone, computeProfileFingerprint(scriptDone));
    const doneState = inspectState();
    expect(doneState.scriptSummary.phaseExamPassed).toBe(true);
    expect(doneState.scriptSummary.isPhaseFullyPassed).toBe(true);
    expect(doneState.progress.isScriptGateActive).toBe(false);
    expect(doneState.progress.chapterLocks["lesson_01"]?.isLocked).toBe(false);
    expect(doneState.breakdown.baseLetters.learned).toBe(22);
    expect(doneState.breakdown.variants.learned).toBe(9);
    expect(doneState.breakdown.vowels.learned).toBe(7);

    // 5. advanced_all: all script items mastered with >= 2 passed SkillPillar channels
    const advancedAll = resolveDevExperienceConfig({ enabled: true, preset: "advanced_all" }, {});
    devRepo.applyProfile(advancedAll, computeProfileFingerprint(advancedAll));
    const advancedState = inspectState();
    expect(advancedState.scriptSummary.phaseExamPassed).toBe(true);
    expect(advancedState.breakdown.baseLetters.mastered).toBe(22);
    expect(advancedState.breakdown.variants.mastered).toBe(9);
    expect(advancedState.breakdown.vowels.mastered).toBe(7);
    const letterLogs = db
      .select()
      .from(srsReviewLogs)
      .all()
      .filter((r) => r.itemId === "letter_01" && r.isCorrect === 1);
    expect(new Set(letterLogs.map((r) => r.skillPillar)).size).toBeGreaterThanOrEqual(2);

    const vowelLogs = db
      .select()
      .from(srsReviewLogs)
      .all()
      .filter((r) => r.itemId === "vowel_surayt_1" && r.isCorrect === 1);
    expect(new Set(vowelLogs.map((r) => r.skillPillar))).toEqual(new Set(["serto_reading"]));

    const variantLogs = db
      .select()
      .from(srsReviewLogs)
      .all()
      .filter((r) => r.itemId === "letter_03" && r.isCorrect === 1);
    expect(new Set(variantLogs.map((r) => r.skillPillar))).toEqual(new Set(["serto_reading"]));
  });

  test("script_skipped_mid_phase_1 skips onboarding and Deel 1, landing halfway through UI Fase 2", async () => {
    const { db } = await createTestDrizzleDb();
    seedSampleCurriculum(db);
    seedSampleAlphabet(db);

    const devRepo = new DevSeedRepository(db as any);
    const lessonRepo = new LessonRepository(db as any);
    const examRepo = new ExamRepository(db as any);
    const studyRepo = new StudyContentRepository(db as any);

    const profile = resolveDevExperienceConfig(
      { enabled: true, preset: "script_skipped_mid_phase_1" },
      {}
    );
    devRepo.applyProfile(profile, computeProfileFingerprint(profile));

    // Onboarding is skipped: completed + legal consent are persisted
    const prefs = studyRepo.getOnboardingPreferences();
    expect(prefs.completed).toBe(true);
    expect(prefs.legalAcceptedAt).not.toBeNull();

    // Deel 1 skipped (no completed script lessons) and Fasetoets 1 passed
    const examResults = examRepo.getAllResults();
    expect(studyRepo.isScriptPhaseSkipped()).toBe(true);
    const scriptSummary = resolveScriptPhaseSummary(
      studyRepo.getScriptLessonProgress(),
      studyRepo.isScriptPhaseSkipped(),
      examResults[SCRIPT_PHASE_EXAM_KEY] ?? null
    );
    expect(scriptSummary.completedCount).toBe(0);
    expect(scriptSummary.phaseExamPassed).toBe(true);
    expect(scriptSummary.isPhaseFullyPassed).toBe(true);

    // Chapters 1-2 passed, chapter 3 in progress, chapter 4 still upcoming
    const allLessons = lessonRepo.getAllWithProgress();
    const byOrder = new Map(allLessons.map((l) => [l.orderIndex, l]));
    expect(byOrder.get(1)?.chapterState).toBe("passed");
    expect(byOrder.get(2)?.chapterState).toBe("passed");
    expect(byOrder.get(3)?.chapterState).toBe("in_progress");
    expect(byOrder.get(4)?.chapterState).toBe("upcoming");

    const progress = resolveLearningProgress(
      allLessons,
      examResults,
      examRepo.getActiveSessionSummaries(),
      Date.now(),
      scriptSummary
    );
    expect(progress.isScriptGateActive).toBe(false);
    expect(progress.passedChaptersCount).toBe(2);
    expect(progress.chapterLocks["lesson_03"]?.isLocked).toBe(false);
    expect(progress.chapterLocks["lesson_04"]?.isLocked).toBe(true);
    expect(progress.currentPhase?.phase.id).toBe(1);
    expect(progress.primaryAction?.kind).toBe("lesson");
  });

  test("review_due preset seeds open word reviews and struggle words with listening passed", async () => {
    const { db } = await createTestDrizzleDb();
    seedSampleCurriculum(db);
    seedSampleAlphabet(db);

    const devRepo = new DevSeedRepository(db as any);
    const analyticsRepo = new AnalyticsRepository(db as any);
    const lessonRepo = new LessonRepository(db as any);
    const examRepo = new ExamRepository(db as any);
    const studyRepo = new StudyContentRepository(db as any);

    const fixedNow = new Date(2026, 11, 20, 12, 0, 0);
    const nowMs = fixedNow.getTime();
    const profile = resolveDevExperienceConfig({ enabled: true, preset: "review_due" }, {});
    devRepo.applyProfile(profile, computeProfileFingerprint(profile), fixedNow);

    expect(analyticsRepo.getVocabularyBreakdown(nowMs).dueNowCount).toBe(8);

    const queue = analyticsRepo.getDueReviewQueue(10, nowMs);
    expect(queue).toHaveLength(8);
    expect(queue.filter((card) => card.lapses >= 2)).toHaveLength(2);
    expect(queue.every((card) => card.passedPillars.includes("vocabulary"))).toBe(true);
    expect(queue.every((card) => card.passedPillars.includes("listening"))).toBe(true);
    expect(analyticsRepo.getStruggleWords(10)).toHaveLength(2);

    const dueIds = new Set(queue.map((card) => card.word.id));
    const nonDueWordCards = db
      .select()
      .from(srsCards)
      .all()
      .filter((card) => card.itemType === "word" && !dueIds.has(card.itemId));
    expect(nonDueWordCards.every((card) => card.nextReviewAt > nowMs)).toBe(true);

    const firstStep = buildReviewStepForCard(
      queue[0],
      queue.map((card) => card.word),
      1,
      false,
      false
    );
    expect(firstStep.type).toBe("serto_only_to_nl");

    const allLessons = lessonRepo.getAllWithProgress();
    const byOrder = new Map(allLessons.map((lesson) => [lesson.orderIndex, lesson]));
    expect(byOrder.get(1)?.chapterState).toBe("passed");
    expect(byOrder.get(2)?.chapterState).toBe("passed");
    expect(byOrder.get(3)?.chapterState).toBe("in_progress");
    expect(studyRepo.getOnboardingPreferences().completed).toBe(true);

    const examResults = examRepo.getAllResults();
    const scriptSummary = resolveScriptPhaseSummary(
      studyRepo.getScriptLessonProgress(),
      studyRepo.isScriptPhaseSkipped(),
      examResults[SCRIPT_PHASE_EXAM_KEY] ?? null
    );
    const progress = resolveLearningProgress(
      allLessons,
      examResults,
      examRepo.getActiveSessionSummaries(),
      nowMs,
      scriptSummary
    );
    expect(progress.primaryAction?.kind).toBe("lesson");
  });

  test("chapter_3_exam_ready preset leaves chapter 3 ready for its exam", async () => {
    const { db } = await createTestDrizzleDb();
    seedSampleCurriculum(db);
    seedSampleAlphabet(db);

    const devRepo = new DevSeedRepository(db as any);
    const lessonRepo = new LessonRepository(db as any);
    const examRepo = new ExamRepository(db as any);
    const studyRepo = new StudyContentRepository(db as any);

    const profile = resolveDevExperienceConfig(
      { enabled: true, preset: "chapter_3_exam_ready" },
      {}
    );
    devRepo.applyProfile(profile, computeProfileFingerprint(profile));

    const allLessons = lessonRepo.getAllWithProgress();
    const byOrder = new Map(allLessons.map((lesson) => [lesson.orderIndex, lesson]));
    expect(byOrder.get(1)?.chapterState).toBe("passed");
    expect(byOrder.get(2)?.chapterState).toBe("passed");
    expect(byOrder.get(3)?.chapterState).toBe("ready_for_exam");
    expect(byOrder.get(3)?.learnedWords).toBe(4);
    expect(byOrder.get(4)?.learnedWords).toBe(0);

    const examResults = examRepo.getAllResults();
    const scriptSummary = resolveScriptPhaseSummary(
      studyRepo.getScriptLessonProgress(),
      studyRepo.isScriptPhaseSkipped(),
      examResults[SCRIPT_PHASE_EXAM_KEY] ?? null
    );
    const progress = resolveLearningProgress(
      allLessons,
      examResults,
      examRepo.getActiveSessionSummaries(),
      Date.now(),
      scriptSummary
    );
    const action = progress.primaryAction;
    expect(action?.kind).toBe("chapter_exam");
    if (action?.kind === "chapter_exam") {
      expect(action.examKey).toBe("chapter_lesson_03");
    }
  });

  test("fresh_onboarded preset persists onboarding consent without seeding progress", async () => {
    const { db } = await createTestDrizzleDb();
    seedSampleCurriculum(db);

    const devRepo = new DevSeedRepository(db as any);
    const studyRepo = new StudyContentRepository(db as any);

    const profile = resolveDevExperienceConfig({ enabled: true, preset: "fresh_onboarded" }, {});
    devRepo.applyProfile(profile, computeProfileFingerprint(profile));

    expect(db.select().from(srsCards).all()).toHaveLength(0);
    expect(db.select().from(srsReviewLogs).all()).toHaveLength(0);
    expect(db.select().from(dailyActivity).all()).toHaveLength(0);

    const prefs = studyRepo.getOnboardingPreferences();
    expect(prefs.completed).toBe(true);
    expect(prefs.legalAcceptedAt).not.toBeNull();
    expect(prefs.learnerProfile).toBe("beginner");
  });

  test("fresh preset resets persisted onboarding and user preferences so onboarding restarts on reload", async () => {
    const { db } = await createTestDrizzleDb();
    seedSampleCurriculum(db);

    const devRepo = new DevSeedRepository(db as any);
    const studyRepo = new StudyContentRepository(db as any);
    const preferencesRepo = new UserPreferencesRepository(db as any);
    const storedPrefs = {
      scriptMode: "serto_only" as const,
      reviewSilentMode: true,
      scriptAutoPlayAudio: true,
      scriptSpeakingMode: "focus" as const,
      dictionarySortMode: "az_nl" as const,
      dictionaryFilter: "learned" as const,
    };

    studyRepo.saveOnboardingPreferences({
      completed: true,
      learnerProfile: "heritage",
      legalAcceptedAt: "2026-12-17T10:30:00.000Z",
      legalVersion: "1.0",
    });
    preferencesRepo.saveUserPreferences(storedPrefs);
    expect(studyRepo.getOnboardingPreferences().completed).toBe(true);

    const seededProfile = resolveDevExperienceConfig(
      { enabled: true, applyMode: "always", preset: "phase_1_done" },
      {}
    );
    devRepo.applyProfile(seededProfile, computeProfileFingerprint(seededProfile));

    const metaAfterSeed = db.select().from(appMeta).all();
    const seededOnboardingRow = metaAfterSeed.find((row) => row.key === ONBOARDING_PREFS_META_KEY);
    const seededOnboardingJson = JSON.parse(seededOnboardingRow!.value);
    expect(Object.keys(seededOnboardingJson).sort()).toEqual([
      "completed",
      "learnerProfile",
      "legalAcceptedAt",
      "legalVersion",
    ]);
    expect(seededOnboardingJson).toMatchObject({
      completed: true,
      learnerProfile: "beginner",
    });
    expect(metaAfterSeed.find((row) => row.key === USER_PREFERENCES_META_KEY)).toBeUndefined();

    preferencesRepo.saveUserPreferences(storedPrefs);

    const freshProfile = resolveDevExperienceConfig(
      { enabled: true, applyMode: "always", preset: "fresh" },
      {}
    );
    devRepo.applyProfile(freshProfile, computeProfileFingerprint(freshProfile));

    expect(studyRepo.getOnboardingPreferences()).toEqual({
      completed: false,
      learnerProfile: "beginner",
      legalAcceptedAt: null,
      legalVersion: null,
    });
    const remainingMetaKeys = db
      .select()
      .from(appMeta)
      .all()
      .map((row) => row.key);
    expect(remainingMetaKeys).not.toContain(USER_PREFERENCES_META_KEY);
    expect(remainingMetaKeys).not.toContain(ONBOARDING_PREFS_META_KEY);
  });

  test("p1_bayto_leak_test seeds orders 1..3 and parked 98 (including plan) while leaving order 4 unlocked with no learned words", async () => {
    const { db } = await createTestDrizzleDb();
    seedSampleCurriculum(db);
    seedSampleAlphabet(db);

    // Add parked order 98 (lesson_01_olafbeth-1) containing w_u01_plan_5fc251 (priority_tier = 3)
    db.insert(lessons)
      .values({
        id: "lesson_01_olafbeth-1",
        slug: "lesson_01_olafbeth-1",
        titleNl: "Bijzondere klanken",
        titleSuraytLat: "Olafbeth 1",
        titleSuraytSerto: "ܐܳܠܰܦܒܶܝܬ",
        locationTheme: "Tur Abdin",
        orderIndex: 98,
        coursePart: 0,
        sourceSection: "1.1",
        descriptionNl: "Beschrijving 98",
      })
      .run();

    db.insert(words)
      .values({
        id: "w_u01_plan_5fc251",
        lessonId: "lesson_01_olafbeth-1",
        suraytLat: "plan",
        suraytLatSearch: "plan",
        suraytSerto: "ܦܠܰܢ",
        suraytSertoUnvocalized: "ܦܠܢ",
        partOfSpeech: "noun",
        translationNl: "plan, bouwplan",
        translationEn: "plan",
        translationDe: "Plan",
        category: "alledaags",
        priorityTier: 3,
      })
      .run();

    const devRepo = new DevSeedRepository(db as any);
    const lessonRepo = new LessonRepository(db as any);
    const examRepo = new ExamRepository(db as any);
    const studyRepo = new StudyContentRepository(db as any);

    const profile = resolveDevExperienceConfig({ enabled: true, preset: "p1_bayto_leak_test" }, {});
    devRepo.applyProfile(profile, computeProfileFingerprint(profile));

    const allLessons = lessonRepo.getAllWithProgress({ includeNonPath: true });
    const byOrder = new Map(allLessons.map((l) => [l.orderIndex, l]));
    expect(byOrder.get(1)?.chapterState).toBe("passed");
    expect(byOrder.get(2)?.chapterState).toBe("passed");
    expect(byOrder.get(3)?.chapterState).toBe("passed");
    expect(byOrder.get(98)?.chapterState).toBe("passed");
    expect(byOrder.get(4)?.learnedWords).toBe(0);

    const cards = db.select().from(srsCards).all();
    const planCard = cards.find((c) => c.itemId === "w_u01_plan_5fc251");
    expect(planCard).toBeDefined();
    expect(planCard?.repetitions).toBeGreaterThanOrEqual(2);
    expect(planCard?.meaningQualified).toBe(1);

    const examResults = examRepo.getAllResults();
    const scriptSummary = resolveScriptPhaseSummary(
      studyRepo.getScriptLessonProgress(),
      studyRepo.isScriptPhaseSkipped(),
      examResults[SCRIPT_PHASE_EXAM_KEY] ?? null
    );
    const progress = resolveLearningProgress(
      allLessons,
      examResults,
      examRepo.getActiveSessionSummaries(),
      Date.now(),
      scriptSummary
    );
    expect(progress.isScriptGateActive).toBe(false);
    expect(progress.chapterLocks["lesson_04"]?.isLocked).toBe(false);
  });

  test("story_stress_test unlocks story_16_tlobo-w-gworo, leaves parked 98 and ch 35 untouched, clears story milestones, and omits today's daily_activity row", async () => {
    const { db } = await createTestDrizzleDb();
    seedSampleAlphabet(db);

    const sampleLessons = [
      {
        id: "lesson_16_tlobo-w-gworo",
        orderIndex: 34,
        coursePart: 1,
        titleNl: "Liefde & huwelijk",
      },
      { id: "lesson_01_olafbeth-1", orderIndex: 98, coursePart: 0, titleNl: "Bijzondere klanken" },
      {
        id: "lesson_17_mazlo-l-turabdin",
        orderIndex: 35,
        coursePart: 2,
        titleNl: "Reis naar Tur Abdin",
      },
    ];
    for (const item of sampleLessons) {
      db.insert(lessons)
        .values({
          id: item.id,
          slug: item.id,
          titleNl: item.titleNl,
          titleSuraytLat: item.id,
          titleSuraytSerto: "ܕܰܪܣܐ",
          locationTheme: "Tur Abdin",
          orderIndex: item.orderIndex,
          coursePart: item.coursePart,
          sourceSection: `1.${item.orderIndex}`,
          descriptionNl: item.titleNl,
        })
        .run();

      db.insert(words)
        .values({
          id: `${item.id}_w1`,
          lessonId: item.id,
          suraytLat: "word",
          suraytLatSearch: "word",
          suraytSerto: "ܡܶܠܬܐ",
          suraytSertoUnvocalized: "ܡܠܬܐ",
          partOfSpeech: "noun",
          translationNl: "woord",
          translationEn: "word",
          translationDe: "Wort",
          category: "alledaags",
          priorityTier: item.orderIndex === 98 ? 3 : 2,
        })
        .run();
    }

    // Pre-seed a completed milestone for story_16 to confirm reset wipes it
    db.insert(studyMilestones)
      .values({
        key: "chapter_story_story_16_tlobo-w-gworo",
        status: "completed",
        bestScore: 100,
        completedAt: 1000,
      })
      .run();

    const devRepo = new DevSeedRepository(db as any);
    const lessonRepo = new LessonRepository(db as any);
    const storyRepo = new ChapterStoryRepository(db as any);

    const fixedNow = new Date(2026, 11, 22, 13, 30, 0);
    const profile = resolveDevExperienceConfig({ enabled: true, preset: "story_stress_test" }, {});
    devRepo.applyProfile(profile, computeProfileFingerprint(profile), fixedNow);

    const allLessons = lessonRepo.getAllWithProgress({ includeNonPath: true });
    const byId = new Map(allLessons.map((l) => [l.id, l]));
    expect(byId.get("lesson_16_tlobo-w-gworo")?.chapterState).toBe("passed");
    expect(byId.get("lesson_01_olafbeth-1")?.learnedWords).toBe(0);
    expect(byId.get("lesson_17_mazlo-l-turabdin")?.learnedWords).toBe(0);

    const completedStories = storyRepo.getCompletedStories();
    expect(completedStories).toEqual({});

    const story16 = getChapterStoryById("story_16_tlobo-w-gworo")!;
    const story17 = getChapterStoryById("story_17_mazlo-l-turabdin")!;
    expect(
      resolveChapterStoryStatus(story16, byId.get("lesson_16_tlobo-w-gworo"), completedStories)
    ).toBe("available");
    expect(
      resolveChapterStoryStatus(story17, byId.get("lesson_17_mazlo-l-turabdin"), completedStories)
    ).toBe("locked");

    const activityRows = db.select().from(dailyActivity).all();
    expect(activityRows.find((r) => r.dateIso === "2026-12-22")).toBeUndefined();
    expect(activityRows.find((r) => r.dateIso === "2026-12-19")?.xpEarned).toBe(
      totalXpForLevel(11)
    );
  });

  test("preserves ADR-013 priorityTier ordering, SRS invariants, and migration flag across reset", async () => {
    const { db } = await createTestDrizzleDb();
    db.insert(lessons)
      .values([
        {
          id: "lesson_a_passed",
          slug: "les-1",
          coursePart: 1,
          titleNl: "Les 1",
          titleSuraytLat: "Darso 1",
          titleSuraytSerto: "ܕܰܪܣܐ",
          locationTheme: "Tur Abdin",
          sourceSection: "1.1",
          descriptionNl: "Les 1",
          orderIndex: 1,
        },
        {
          id: "lesson_b_in_progress",
          slug: "les-2",
          coursePart: 1,
          titleNl: "Les 2",
          titleSuraytLat: "Darso 2",
          titleSuraytSerto: "ܕܰܪܣܐ",
          locationTheme: "Tur Abdin",
          sourceSection: "1.2",
          descriptionNl: "Les 2",
          orderIndex: 2,
        },
      ])
      .run();
    db.insert(words)
      .values([
        {
          id: "w_z_core",
          lessonId: "lesson_b_in_progress",
          suraytSerto: "ܒܰܝܬܳܐ",
          suraytSertoUnvocalized: "ܒܝܬܐ",
          suraytLat: "bayto",
          suraytLatSearch: "bayto",
          partOfSpeech: "noun",
          translationNl: "huis",
          translationEn: "house",
          translationDe: "Haus",
          category: "alledaags",
          priorityTier: 1,
          audioUrl: "https://example.test/bayto.mp3",
        },
        {
          id: "w_a_standard",
          lessonId: "lesson_b_in_progress",
          suraytSerto: "ܟܬܳܒܳܐ",
          suraytSertoUnvocalized: "ܟܬܒܐ",
          suraytLat: "kṯobo",
          suraytLatSearch: "kthobo",
          partOfSpeech: "noun",
          translationNl: "boek",
          translationEn: "book",
          translationDe: "Buch",
          category: "alledaags",
          priorityTier: 2,
          audioUrl: "https://example.test/kthobo.mp3",
        },
        {
          id: "w_passed_shared",
          lessonId: "lesson_a_passed",
          suraytSerto: "ܫܠܳܡܳܐ",
          suraytSertoUnvocalized: "ܫܠܡܐ",
          suraytLat: "slomo",
          suraytLatSearch: "slomo",
          partOfSpeech: "noun",
          translationNl: "hallo",
          translationEn: "hello",
          translationDe: "Hallo",
          category: "alledaags",
          priorityTier: 1,
          audioUrl: "https://example.test/slomo.mp3",
        },
      ])
      .run();
    db.insert(lessonWords)
      .values([
        { lessonId: "lesson_a_passed", wordId: "w_passed_shared", orderIndex: 1 },
        { lessonId: "lesson_b_in_progress", wordId: "w_passed_shared", orderIndex: 5 },
        { lessonId: "lesson_b_in_progress", wordId: "w_z_core", orderIndex: 1 },
        { lessonId: "lesson_b_in_progress", wordId: "w_a_standard", orderIndex: 2 },
      ])
      .run();
    db.insert(speakingProgress)
      .values({
        itemId: "w_z_core",
        itemKind: "word",
        status: "confident",
        attempts: 2,
        lastPracticedAt: 1000,
      })
      .run();
    db.insert(appMeta).values({ key: "speaking_progress_migrated_v1", value: "1" }).run();

    const devRepo = new DevSeedRepository(db as any);
    const analyticsRepo = new AnalyticsRepository(db as any);
    const fixedNow = new Date(2026, 11, 28, 12, 0, 0);
    const profile = resolveDevExperienceConfig(
      {
        enabled: true,
        streakDays: 1,
        totalXp: 500,
        todayXp: 50,
        chapters: { 1: "passed", 2: "in_progress" },
        reviewDue: { dueWordCount: 2, struggleWordCount: 1, listeningPassed: true },
      },
      {}
    );

    const summary = devRepo.applyProfile(profile, computeProfileFingerprint(profile), fixedNow);
    expect(summary.seededCardsCount).toBe(2);
    expect(summary.reviewDue).toEqual({ dueWordCount: 2, struggleWordCount: 1 });

    // Speaking progress is wiped while one-time migration flag stays intact.
    expect(db.select().from(speakingProgress).all()).toHaveLength(0);
    expect(
      db
        .select()
        .from(appMeta)
        .all()
        .find((r) => r.key === "speaking_progress_migrated_v1")?.value
    ).toBe("1");

    // In-progress chapter seeds priorityTier=1 (w_z_core) before w_a_standard.
    const cards = db.select().from(srsCards).all();
    expect(cards.find((c) => c.itemId === "w_z_core")).toBeDefined();
    expect(cards.find((c) => c.itemId === "w_a_standard")).toBeUndefined();

    // Struggle card invariants: learning status, intervalDays=1, totalReviews >= totalCorrect + lapses.
    const struggle = cards.find((c) => c.itemId === "w_passed_shared")!;
    expect(struggle.status).toBe("learning");
    expect(struggle.intervalDays).toBe(1);
    expect(struggle.correctStreak).toBe(0);
    expect(struggle.totalReviews).toBeGreaterThanOrEqual(struggle.totalCorrect + struggle.lapses);
    expect(struggle.lastReviewedAt).toBe(struggle.nextReviewAt);

    // StruggleWordsCard still sees the demoted learning card.
    expect(analyticsRepo.getStruggleWords(5).map((w) => w.id)).toContain("w_passed_shared");

    // listeningPassed really skips audio_only when audioUrl is present.
    const queue = analyticsRepo.getDueReviewQueue(5, fixedNow.getTime());
    const firstStep = buildReviewStepForCard(
      queue[0],
      queue.map((c) => c.word),
      1,
      false,
      false
    );
    expect(firstStep.type).toBe("serto_only_to_nl");

    // streakDays === 1 honors todayXp (50) instead of dumping all 500 XP into today.
    const activityRows = db.select().from(dailyActivity).all();
    expect(activityRows.find((r) => r.dateIso === "2026-12-28")?.xpEarned).toBe(50);
    expect(activityRows.find((r) => r.dateIso === "2026-12-25")?.xpEarned).toBe(450);
  });

  test("deletes stale local progress backup snapshot when applying a dev preset", async () => {
    const deleteSpy = jest
      .spyOn(progressBackupStorage, "deleteBackupSnapshotFile")
      .mockImplementation(() => undefined);
    try {
      const { db } = await createTestDrizzleDb();
      seedSampleAlphabet(db);
      seedSampleCurriculum(db);
      const repo = new DevSeedRepository(db);
      const profile = resolveDevExperienceConfig({
        enabled: true,
        preset: "fresh",
        applyMode: "always",
      });
      const fingerprint = computeProfileFingerprint(profile);

      repo.applyProfile(profile, fingerprint, new Date("2026-12-28T12:00:00Z"));
      expect(deleteSpy).toHaveBeenCalledTimes(1);
    } finally {
      deleteSpy.mockRestore();
    }
  });

  test("seeds welcome-back and backup meta flags only when welcomeBackPending is true", async () => {
    const { db } = await createTestDrizzleDb();
    seedSampleAlphabet(db);
    seedSampleCurriculum(db);
    const repo = new DevSeedRepository(db);
    const fixedNow = new Date("2026-12-28T12:00:00Z");

    const wbProfile = resolveDevExperienceConfig(
      { enabled: true, preset: "welcome_back_chapter" },
      {}
    );
    repo.applyProfile(wbProfile, computeProfileFingerprint(wbProfile), fixedNow);

    const readMetaMap = () =>
      new Map(
        db
          .select()
          .from(appMeta)
          .all()
          .map((row) => [row.key, row.value])
      );

    const wbMeta = readMetaMap();
    expect(wbMeta.get("welcome_back_pending")).toBe("1");
    expect(wbMeta.get("cloud_backup_notice_seen")).toBe("1");
    expect(wbMeta.get("cloud_backup_enabled")).toBe("1");
    expect(wbMeta.get("cloud_backup_last_synced_at")).toBe(String(fixedNow.getTime()));

    const regularProfile = resolveDevExperienceConfig({ enabled: true, preset: "mid_phase_1" }, {});
    repo.applyProfile(regularProfile, computeProfileFingerprint(regularProfile), fixedNow);

    const regularMeta = readMetaMap();
    expect(regularMeta.get("welcome_back_pending")).toBeUndefined();
    expect(regularMeta.get("cloud_backup_notice_seen")).toBeUndefined();
  });
});
