import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import * as progressBackupStorage from "../../../src/core/backup/progressBackupStorage";
import {
  AnalyticsRepository,
  ChapterStoryRepository,
  ExamRepository,
  LessonRepository,
  StudyContentRepository,
} from "../../../src/core/db/repositories";
import { DevSeedRepository } from "../../../src/dev/DevSeedRepository";
import {
  appMeta,
  dailyActivity,
  lessons,
  lessonWords,
  speakingProgress,
  srsCards,
  studyMilestones,
  words,
} from "../../../src/db/schema";
import {
  computeProfileFingerprint,
  resolveDevExperienceConfig,
} from "../../../src/dev/devConfigResolver";
import { buildReviewStepForCard } from "../../../src/engine/lessonStepSequencer";
import { resolveLearningProgress } from "../../../src/engine/learningProgress";
import { totalXpForLevel } from "../../../src/engine/levels";
import { resolveScriptPhaseSummary } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { SCRIPT_PHASE_EXAM_KEY } from "../../../src/features/alphabet/engine/scriptExamEngine";
import {
  getChapterStoryById,
  resolveChapterStoryStatus,
} from "../../../src/features/chapter-story/model/chapterStoryModel";
import { seedSampleAlphabet, seedSampleCurriculum } from "./devSeedTestHelpers";

describe("DevSeedRepository edge cases, invariants & backup metadata (in-memory sql.js)", () => {
  test("p1_bayto_leak_test seeds orders 1..3 and parked 98 (including plan) while leaving order 4 unlocked with no learned words", async () => {
    const { db } = await createTestDrizzleDb();
    seedSampleCurriculum(db);
    seedSampleAlphabet(db);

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

    expect(db.select().from(speakingProgress).all()).toHaveLength(0);
    expect(
      db
        .select()
        .from(appMeta)
        .all()
        .find((r) => r.key === "speaking_progress_migrated_v1")?.value
    ).toBe("1");

    const cards = db.select().from(srsCards).all();
    expect(cards.find((c) => c.itemId === "w_z_core")).toBeDefined();
    expect(cards.find((c) => c.itemId === "w_a_standard")).toBeUndefined();

    const struggle = cards.find((c) => c.itemId === "w_passed_shared")!;
    expect(struggle.status).toBe("learning");
    expect(struggle.intervalDays).toBe(1);
    expect(struggle.correctStreak).toBe(0);
    expect(struggle.totalReviews).toBeGreaterThanOrEqual(struggle.totalCorrect + struggle.lapses);
    expect(struggle.lastReviewedAt).toBe(struggle.nextReviewAt);

    expect(analyticsRepo.getStruggleWords(5).map((w) => w.id)).toContain("w_passed_shared");

    const queue = analyticsRepo.getDueReviewQueue(5, fixedNow.getTime());
    const firstStep = buildReviewStepForCard(
      queue[0],
      queue.map((c) => c.word),
      1,
      false,
      false
    );
    expect(firstStep.type).toBe("serto_only_to_nl");

    const activityRows = db.select().from(dailyActivity).all();
    expect(activityRows.find((r) => r.dateIso === "2026-12-28")?.xpEarned).toBe(50);
    expect(activityRows.find((r) => r.dateIso === "2026-12-25")?.xpEarned).toBe(450);
  });

  test("deletes stale local progress backup snapshot when applying a dev preset", async () => {
    const deleteSpy = jest
      .spyOn(progressBackupStorage, "deleteBackupSnapshotFile")
      .mockReturnValue(true);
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
    expect(wbMeta.get("cloud_backup_notice_seen_v2")).toBe("1");
    expect(wbMeta.get("cloud_backup_enabled")).toBe("1");
    expect(wbMeta.get("cloud_backup_last_synced_at")).toBe(String(fixedNow.getTime()));

    const saveStepKeys = [
      "backup_save_offer_state",
      "backup_linked_progress_file",
      "backup_last_manual_export_at",
    ];
    for (const key of saveStepKeys) db.insert(appMeta).values({ key, value: "1" }).run();

    const regularProfile = resolveDevExperienceConfig({ enabled: true, preset: "mid_phase_1" }, {});
    repo.applyProfile(regularProfile, computeProfileFingerprint(regularProfile), fixedNow);

    const regularMeta = readMetaMap();
    expect(regularMeta.get("welcome_back_pending")).toBeUndefined();
    expect(regularMeta.get("cloud_backup_notice_seen_v2")).toBeUndefined();
    for (const key of saveStepKeys) expect(regularMeta.has(key)).toBe(false);
  });
});
