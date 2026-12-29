import { eq } from "drizzle-orm";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { ProgressBackupRepository } from "../../../src/core/db/repositories/ProgressBackupRepository";
import {
  BACKUP_RECONCILED_META_KEY,
  CLOUD_BACKUP_ENABLED_META_KEY,
  CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY,
  CLOUD_BACKUP_NOTICE_SEEN_META_KEY,
  PROGRESS_BACKUP_SCHEMA_VERSION,
  ProgressBackupPayload,
  SRS_MEANING_QUALIFIED_BACKFILLED_META_KEY,
  WELCOME_BACK_PENDING_META_KEY,
} from "../../../src/core/backup/progressBackupModel";
import {
  appMeta,
  dailyActivity,
  examResults,
  examSessions,
  feedbackOutbox,
  lessons,
  speakingProgress,
  srsCards,
  srsReviewLogs,
  studyMilestones,
} from "../../../src/db/schema";

describe("ProgressBackupRepository integration", () => {
  test("exports and restores all 6 progress tables + allowlisted app_meta while excluding feedback_outbox and exam_sessions", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    try {
      const repo = new ProgressBackupRepository(db);

      // Seed static curriculum row + user progress + excluded tables.
      db.insert(lessons)
        .values({
          id: "lesson_03_slomo",
          slug: "slomo",
          titleNl: "Begroeten",
          titleSuraytLat: "Šlomo",
          titleSuraytSerto: "ܫܠܳܡܐ",
          locationTheme: "Midyat",
          orderIndex: 1,
          coursePart: 2,
          sourceSection: "1.3",
          descriptionNl: "Begroeten",
        })
        .run();

      db.insert(srsCards)
        .values({
          itemId: "w_slomo",
          itemType: "word",
          status: "review",
          easinessFactor: 2.6,
          stability: 4.5,
          difficulty: 4.2,
          intervalDays: 6,
          repetitions: 3,
          lapses: 0,
          correctStreak: 3,
          totalReviews: 3,
          totalCorrect: 3,
          avgResponseMs: 1100,
          lastReviewedAt: 1700000000000,
          nextReviewAt: 1700518400000,
          meaningQualified: 1,
        })
        .run();

      db.insert(srsReviewLogs)
        .values({
          itemId: "w_slomo",
          skillPillar: "serto_reading",
          rating: 4,
          isCorrect: 1,
          responseTimeMs: 1100,
          reviewedAt: 1700000000000,
        })
        .run();

      db.insert(dailyActivity)
        .values({
          dateIso: "2026-12-28",
          studySeconds: 240,
          reviewsCompleted: 8,
          lessonsCompleted: 1,
          xpEarned: 80,
        })
        .run();

      db.insert(examResults)
        .values({
          examKey: "phase_script",
          examType: "script_phase",
          passed: 1,
          bestScore: 95,
          attempts: 1,
          needsRemediation: 0,
          remediationWordIdsJson: "[]",
          passedAt: 1700000000000,
        })
        .run();

      db.insert(studyMilestones)
        .values({
          key: "script_lesson_script_01_letters_a",
          status: "completed",
          bestScore: 100,
          completedAt: 1700000000000,
        })
        .run();

      db.insert(speakingProgress)
        .values({
          itemId: "w_slomo",
          itemKind: "word",
          status: "confident",
          attempts: 2,
          confidentCount: 2,
          pinned: 1,
          deferred: 0,
          lastPracticedAt: 1700000000000,
        })
        .run();

      // Excluded tables
      db.insert(feedbackOutbox)
        .values({
          id: "fb_secret_1",
          category: "bug",
          message: "Never back this up",
          route: "/lesson",
          createdAt: 1700000000000,
        })
        .run();
      db.insert(examSessions)
        .values({
          examKey: "lesson_03_slomo",
          examType: "chapter",
          questionsJson: "[]",
          startedAt: 1700000000000,
          timeLimitSec: 300,
        })
        .run();

      db.insert(appMeta)
        .values([
          {
            key: "user_onboarding_prefs",
            value: JSON.stringify({ completed: true, legalAcceptedAt: "2026-12-28T10:00:00.000Z" }),
          },
          { key: "reading_bookmark:story_1", value: "4" },
          { key: "reading_ex_progress:ex_1", value: '{"q1":"correct"}' },
          { key: "content_version", value: "31" },
          { key: CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY, value: "12345" },
        ])
        .run();

      const exportedAtMs = 1700000123456;
      const snapshot = repo.exportProgressSnapshot(exportedAtMs);

      expect(snapshot.exportedAtMs).toBe(exportedAtMs);
      expect(snapshot.srsCards).toHaveLength(1);
      expect(snapshot.srsReviewLogs).toHaveLength(1);
      expect(snapshot.dailyActivity).toHaveLength(1);
      expect(snapshot.examResults).toHaveLength(1);
      expect(snapshot.studyMilestones).toHaveLength(1);
      expect(snapshot.speakingProgress).toHaveLength(1);
      expect(snapshot.appMeta.map((m) => m.key)).toEqual([
        "reading_bookmark:story_1",
        "reading_ex_progress:ex_1",
        "user_onboarding_prefs",
      ]);

      // Restore into a brand-new database.
      const fresh = await createTestDrizzleDb();
      try {
        const freshRepo = new ProgressBackupRepository(fresh.db);
        const result = freshRepo.restoreProgressSnapshot(snapshot);

        expect(result).toEqual({ showWelcomeBack: true, lastSyncedAtMs: exportedAtMs });
        expect(freshRepo.isWelcomeBackPending()).toBe(true);
        expect(freshRepo.isBackupNoticeSeen()).toBe(true);
        expect(freshRepo.getLastSyncedAtMs()).toBe(exportedAtMs);

        expect(fresh.db.select().from(srsCards).all()).toHaveLength(1);
        expect(fresh.db.select().from(srsReviewLogs).all()).toHaveLength(1);
        expect(fresh.db.select().from(dailyActivity).all()).toHaveLength(1);
        expect(fresh.db.select().from(examResults).all()).toHaveLength(1);
        expect(fresh.db.select().from(studyMilestones).all()).toHaveLength(1);
        expect(fresh.db.select().from(speakingProgress).all()).toHaveLength(1);
        expect(fresh.db.select().from(feedbackOutbox).all()).toHaveLength(0);
        expect(fresh.db.select().from(examSessions).all()).toHaveLength(0);

        const backfillRow = fresh.db
          .select()
          .from(appMeta)
          .where(eq(appMeta.key, SRS_MEANING_QUALIFIED_BACKFILLED_META_KEY))
          .get();
        expect(backfillRow?.value).toBe("1");
      } finally {
        fresh.sqlDb.close();
      }
    } finally {
      sqlDb.close();
    }
  });

  test("tolerates duplicate and corrupt rows during restore without rolling back valid rows", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    try {
      const repo = new ProgressBackupRepository(db);
      const payload: ProgressBackupPayload = {
        schemaVersion: PROGRESS_BACKUP_SCHEMA_VERSION,
        exportedAtMs: 1700000000000,
        srsCards: [
          {
            itemId: "w_dup",
            itemType: "word",
            status: "learning",
            easinessFactor: 2.5,
            stability: 1,
            difficulty: 5,
            intervalDays: 1,
            repetitions: 1,
            lapses: 0,
            correctStreak: 1,
            totalReviews: 1,
            totalCorrect: 1,
            avgResponseMs: 900,
            lastReviewedAt: 1700000000000,
            nextReviewAt: 1700086400000,
            meaningQualified: 1,
          },
          // Exact duplicate primary key
          {
            itemId: "w_dup",
            itemType: "word",
            status: "review",
            easinessFactor: 2.5,
            stability: 2,
            difficulty: 5,
            intervalDays: 3,
            repetitions: 2,
            lapses: 0,
            correctStreak: 2,
            totalReviews: 2,
            totalCorrect: 2,
            avgResponseMs: 900,
            lastReviewedAt: 1700000000000,
            nextReviewAt: 1700086400000,
            meaningQualified: 1,
          },
          // Deliberately corrupt row (null NOT NULL field)
          {
            itemId: null as unknown as string,
            itemType: "word",
            status: "new",
            easinessFactor: 2.5,
            stability: 0,
            difficulty: 5,
            intervalDays: 0,
            repetitions: 0,
            lapses: 0,
            correctStreak: 0,
            totalReviews: 0,
            totalCorrect: 0,
            avgResponseMs: 0,
            lastReviewedAt: null,
            nextReviewAt: 0,
            meaningQualified: 0,
          },
        ],
        srsReviewLogs: [],
        dailyActivity: [
          {
            dateIso: "2026-12-28",
            studySeconds: 60,
            reviewsCompleted: 1,
            lessonsCompleted: 0,
            xpEarned: 15,
          },
        ],
        examResults: [],
        studyMilestones: [],
        speakingProgress: [],
        appMeta: [],
      };

      const res = repo.restoreProgressSnapshot(payload);
      expect(res.showWelcomeBack).toBe(true);
      expect(db.select().from(srsCards).all()).toHaveLength(1);
      expect(db.select().from(dailyActivity).all()).toHaveLength(1);
    } finally {
      sqlDb.close();
    }
  });

  test("skips welcome-back flag when restored backup contains only completed onboarding with 0 progress", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    try {
      const repo = new ProgressBackupRepository(db);
      const payload: ProgressBackupPayload = {
        schemaVersion: PROGRESS_BACKUP_SCHEMA_VERSION,
        exportedAtMs: 1700000000000,
        srsCards: [],
        srsReviewLogs: [],
        dailyActivity: [],
        examResults: [],
        studyMilestones: [],
        speakingProgress: [],
        appMeta: [
          {
            key: "user_onboarding_prefs",
            value: JSON.stringify({ completed: true, legalAcceptedAt: "2026-12-28T10:00:00.000Z" }),
          },
        ],
      };

      const res = repo.restoreProgressSnapshot(payload);
      expect(res.showWelcomeBack).toBe(false);
      expect(repo.isWelcomeBackPending()).toBe(false);
    } finally {
      sqlDb.close();
    }
  });

  test("resetAllUserProgress clears all progress tables, user app_meta keys, and reading_bookmark/reading_ex_progress prefixes", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    try {
      const repo = new ProgressBackupRepository(db);
      db.insert(lessons)
        .values({
          id: "lesson_03_slomo",
          slug: "slomo",
          titleNl: "Begroeten",
          titleSuraytLat: "Šlomo",
          titleSuraytSerto: "ܫܠܳܡܐ",
          locationTheme: "Midyat",
          orderIndex: 1,
          coursePart: 2,
          sourceSection: "1.3",
          descriptionNl: "Begroeten",
        })
        .run();
      db.insert(dailyActivity)
        .values({
          dateIso: "2026-12-28",
          studySeconds: 60,
          reviewsCompleted: 2,
          lessonsCompleted: 1,
          xpEarned: 25,
        })
        .run();
      db.insert(appMeta)
        .values([
          { key: "content_version", value: "31" },
          { key: CLOUD_BACKUP_ENABLED_META_KEY, value: "0" },
          { key: CLOUD_BACKUP_NOTICE_SEEN_META_KEY, value: "1" },
          { key: CLOUD_BACKUP_LAST_SYNCED_AT_META_KEY, value: "1700000000000" },
          { key: WELCOME_BACK_PENDING_META_KEY, value: "1" },
          { key: "reading_bookmark:story_1", value: "7" },
          { key: "reading_ex_progress:ex_4", value: '{"q1":"correct"}' },
        ])
        .run();

      repo.resetAllUserProgress();

      expect(db.select().from(dailyActivity).all()).toHaveLength(0);
      expect(db.select().from(lessons).all()).toHaveLength(1);
      expect(repo.isWelcomeBackPending()).toBe(false);
      expect(repo.getLastSyncedAtMs()).toBeNull();
      expect(repo.getBackupEnabled()).toBe(true);

      const remainingKeys = db
        .select({ key: appMeta.key })
        .from(appMeta)
        .all()
        .map((r) => r.key)
        .sort();
      expect(remainingKeys).toEqual([
        BACKUP_RECONCILED_META_KEY,
        "content_version",
        SRS_MEANING_QUALIFIED_BACKFILLED_META_KEY,
      ]);
    } finally {
      sqlDb.close();
    }
  });

  test("filters bundled 'new' srs_cards from export, compacts srs_review_logs, and preserves bundled rows via UPDATE on restore", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    try {
      const repo = new ProgressBackupRepository(db);
      // Bundled untouched 'new' card + studied card.
      db.insert(srsCards)
        .values([
          {
            itemId: "w_bundled_untouched",
            itemType: "word",
            status: "new",
            easinessFactor: 2.5,
            stability: 0,
            difficulty: 5,
            intervalDays: 0,
            repetitions: 0,
            lapses: 0,
            correctStreak: 0,
            totalReviews: 0,
            totalCorrect: 0,
            avgResponseMs: 0,
            lastReviewedAt: null,
            nextReviewAt: 0,
            meaningQualified: 0,
          },
          {
            itemId: "w_studied",
            itemType: "word",
            status: "review",
            easinessFactor: 2.6,
            stability: 4,
            difficulty: 4,
            intervalDays: 6,
            repetitions: 3,
            lapses: 0,
            correctStreak: 3,
            totalReviews: 3,
            totalCorrect: 3,
            avgResponseMs: 900,
            lastReviewedAt: 1700000000000,
            nextReviewAt: 1700518400000,
            meaningQualified: 1,
          },
        ])
        .run();

      // Multiple review logs for the same (item_id, skill_pillar, is_correct) tuple.
      db.insert(srsReviewLogs)
        .values([
          {
            itemId: "w_studied",
            skillPillar: "serto_reading",
            rating: 3,
            isCorrect: 1,
            responseTimeMs: 1200,
            reviewedAt: 1700000001000,
          },
          {
            itemId: "w_studied",
            skillPillar: "serto_reading",
            rating: 4,
            isCorrect: 1,
            responseTimeMs: 800,
            reviewedAt: 1700000009000,
          },
        ])
        .run();

      db.insert(speakingProgress)
        .values({
          itemId: "w_studied",
          itemKind: "word",
          status: "confident",
          attempts: 1,
          confidentCount: 1,
          pinned: 0,
          deferred: 0,
          lastPracticedAt: 1700000000000,
        })
        .run();

      const snapshot = repo.exportProgressSnapshot(1700000010000);
      expect(snapshot.srsCards.map((c) => c.itemId)).toEqual(["w_studied"]);
      expect(snapshot.srsReviewLogs).toHaveLength(1);
      expect(snapshot.srsReviewLogs[0].reviewedAt).toBe(1700000009000);

      // Restore into a DB that already has bundled 'new' rows AND a locally studied extra card.
      const fresh = await createTestDrizzleDb();
      try {
        fresh.db
          .insert(srsCards)
          .values([
            {
              itemId: "w_bundled_untouched",
              itemType: "word",
              status: "new",
              easinessFactor: 2.5,
              stability: 0,
              difficulty: 5,
              intervalDays: 0,
              repetitions: 0,
              lapses: 0,
              correctStreak: 0,
              totalReviews: 0,
              totalCorrect: 0,
              avgResponseMs: 0,
              lastReviewedAt: null,
              nextReviewAt: 0,
              meaningQualified: 0,
            },
            {
              itemId: "w_local_extra",
              itemType: "word",
              status: "learning",
              easinessFactor: 2.5,
              stability: 1,
              difficulty: 5,
              intervalDays: 1,
              repetitions: 1,
              lapses: 0,
              correctStreak: 1,
              totalReviews: 1,
              totalCorrect: 1,
              avgResponseMs: 900,
              lastReviewedAt: 1700000000000,
              nextReviewAt: 1700086400000,
              meaningQualified: 1,
            },
          ])
          .run();

        const freshRepo = new ProgressBackupRepository(fresh.db);
        freshRepo.restoreProgressSnapshot(snapshot);

        const allCards = fresh.db.select().from(srsCards).all();
        // Bundled untouched card and local extra card are both preserved (never DELETEd),
        // with local extra card reset back to 'new'.
        expect(allCards.map((c) => c.itemId).sort()).toEqual([
          "w_bundled_untouched",
          "w_local_extra",
          "w_studied",
        ]);
        const resetLocal = allCards.find((c) => c.itemId === "w_local_extra")!;
        expect(resetLocal.status).toBe("new");
        expect(resetLocal.repetitions).toBe(0);
        expect(resetLocal.totalReviews).toBe(0);

        // speaking_progress_migrated_v1 is set when speakingProgress is restored.
        const migratedRow = fresh.db
          .select()
          .from(appMeta)
          .where(eq(appMeta.key, "speaking_progress_migrated_v1"))
          .get();
        expect(migratedRow?.value).toBe("1");
      } finally {
        fresh.sqlDb.close();
      }
    } finally {
      sqlDb.close();
    }
  });

  test("getProgressStateSignature excludes cloud_backup_last_synced_at and backup_reconciled_v1", async () => {
    const { db, sqlDb } = await createTestDrizzleDb();
    try {
      const repo = new ProgressBackupRepository(db);
      const before = repo.getProgressStateSignature();

      repo.setLastSyncedAtMs(1700000001234);
      repo.setBackupReconciled(true);
      const afterMetaOnly = repo.getProgressStateSignature();
      expect(afterMetaOnly).toBe(before);

      db.insert(dailyActivity)
        .values({
          dateIso: "2026-12-29",
          studySeconds: 30,
          reviewsCompleted: 1,
          lessonsCompleted: 0,
          xpEarned: 10,
        })
        .run();
      expect(repo.getProgressStateSignature()).not.toBe(before);
    } finally {
      sqlDb.close();
    }
  });
});
