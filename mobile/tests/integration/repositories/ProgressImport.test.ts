import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { ChapterStoryRepository } from "../../../src/core/db/repositories/ChapterStoryRepository";
import { ProgressBackupRepository } from "../../../src/core/db/repositories/ProgressBackupRepository";
import {
  CLOUD_BACKUP_ENABLED_META_KEY,
  PROGRESS_BACKUP_SCHEMA_VERSION,
  ProgressBackupPayload,
} from "../../../src/core/backup/progressBackupModel";
import {
  DEFAULT_USER_PREFERENCES,
  ONBOARDING_PREFS_META_KEY,
  USER_PREFERENCES_META_KEY,
} from "../../../src/core/preferences/userPreferencesModel";
import {
  appMeta,
  dailyActivity,
  examSessions,
  speakingProgress,
  srsCards,
  srsReviewLogs,
} from "../../../src/db/schema";

const STUDIED_CARD: ProgressBackupPayload["srsCards"][number] = {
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
};

function makeImport(overrides: Partial<ProgressBackupPayload> = {}): ProgressBackupPayload {
  return {
    schemaVersion: PROGRESS_BACKUP_SCHEMA_VERSION,
    exportedAtMs: 1700000009000,
    srsCards: [STUDIED_CARD],
    srsReviewLogs: [
      {
        itemId: "w_slomo",
        skillPillar: "serto_reading",
        rating: 4,
        isCorrect: 1,
        responseTimeMs: 1100,
        reviewedAt: 1700000000000,
      },
    ],
    dailyActivity: [
      {
        dateIso: "2026-12-20",
        studySeconds: 60,
        reviewsCompleted: 1,
        lessonsCompleted: 2,
        xpEarned: 90,
      },
    ],
    examResults: [],
    studyMilestones: [],
    speakingProgress: [],
    appMeta: [],
    ...overrides,
  };
}

async function withRepo(
  run: (
    repo: ProgressBackupRepository,
    db: Awaited<ReturnType<typeof createTestDrizzleDb>>["db"]
  ) => void
): Promise<void> {
  const { db, sqlDb } = await createTestDrizzleDb();
  try {
    db.insert(dailyActivity)
      .values({
        dateIso: "2026-12-28",
        studySeconds: 30,
        reviewsCompleted: 1,
        lessonsCompleted: 1,
        xpEarned: 15,
      })
      .run();
    run(new ProgressBackupRepository(db), db);
  } finally {
    sqlDb.close();
  }
}

describe("ProgressBackupRepository import mode", () => {
  test("replaces progress and round-trips every exported row", async () => {
    await withRepo((repo) => {
      const payload = makeImport();
      repo.restoreProgressSnapshot(payload, "import");

      const exported = repo.exportProgressSnapshot(1);
      expect(exported.srsCards).toEqual([
        // A file without `srsModel` holds a card of the old model, so its memory is converted.
        { ...STUDIED_CARD, stability: expect.closeTo(6, 6), difficulty: expect.closeTo(5.282, 3) },
      ]);
      expect(exported.srsReviewLogs).toEqual(payload.srsReviewLogs);
      expect(exported.dailyActivity).toEqual(payload.dailyActivity);
      expect(repo.getRestoredSnapshotAtMs()).toBe(1700000009000);
      expect(repo.isBackupNoticeSeen()).toBe(true);
    });
  });

  test("a finished chapter story changes the signature, although it never marks the copy dirty", async () => {
    await withRepo((repo, db) => {
      const before = repo.getProgressStateSignature();
      new ChapterStoryRepository(db).recordStoryCompletionWithXp("story_test", 100, 25);
      expect(repo.getProgressStateSignature()).not.toBe(before);
    });
  });

  test("rolls back completely when one row is rejected halfway", async () => {
    await withRepo((repo, db) => {
      const day = makeImport().dailyActivity[0];
      const before = repo.exportProgressSnapshot(1);

      expect(() =>
        repo.restoreProgressSnapshot(makeImport({ dailyActivity: [day, day] }), "import")
      ).toThrow();

      expect(repo.exportProgressSnapshot(1)).toEqual(before);
      expect(db.select().from(srsReviewLogs).all()).toHaveLength(0);
      expect(db.select().from(srsCards).all()).toHaveLength(0);
      expect(db.select().from(speakingProgress).all()).toHaveLength(0);
    });
  });

  test("keeps consents of this device and clears unfinished exams and reading positions", async () => {
    await withRepo((repo, db) => {
      db.insert(appMeta)
        .values([
          { key: "crash_reporting_enabled", value: "0" },
          { key: CLOUD_BACKUP_ENABLED_META_KEY, value: "0" },
          { key: "reading_bookmark:old_story", value: "3" },
          {
            key: ONBOARDING_PREFS_META_KEY,
            value: JSON.stringify({
              completed: false,
              legalAcceptedAt: "2026-12-29T10:00:00.000Z",
              legalVersion: "1.5",
            }),
          },
        ])
        .onConflictDoNothing()
        .run();

      repo.restoreProgressSnapshot(
        makeImport({
          appMeta: [
            { key: "crash_reporting_enabled", value: "1" },
            { key: CLOUD_BACKUP_ENABLED_META_KEY, value: "1" },
            {
              key: ONBOARDING_PREFS_META_KEY,
              value: JSON.stringify({
                completed: true,
                learnerProfile: "heritage",
                legalAcceptedAt: "2020-01-01T00:00:00.000Z",
                legalVersion: "1.0",
              }),
            },
          ],
        }),
        "import"
      );

      const meta = new Map(
        db
          .select()
          .from(appMeta)
          .all()
          .map((row) => [row.key, row.value])
      );
      expect(meta.get("crash_reporting_enabled")).toBe("0");
      expect(meta.get(CLOUD_BACKUP_ENABLED_META_KEY)).toBe("0");
      expect(meta.has("reading_bookmark:old_story")).toBe(false);
      expect(JSON.parse(meta.get(ONBOARDING_PREFS_META_KEY) ?? "{}")).toMatchObject({
        completed: true,
        learnerProfile: "heritage",
        legalAcceptedAt: "2026-12-29T10:00:00.000Z",
        legalVersion: "1.5",
      });
      expect(db.select().from(examSessions).all()).toHaveLength(0);
    });
  });

  test("an import brings the daily goal, but never the sound and haptics choice", async () => {
    await withRepo((repo, db) => {
      const local = { ...DEFAULT_USER_PREFERENCES, soundEffects: true, haptics: false };
      db.insert(appMeta)
        .values({ key: USER_PREFERENCES_META_KEY, value: JSON.stringify(local) })
        .run();
      const file = { ...DEFAULT_USER_PREFERENCES, dailyGoal: "regular", haptics: true };
      repo.restoreProgressSnapshot(
        makeImport({
          appMeta: [{ key: USER_PREFERENCES_META_KEY, value: JSON.stringify(file) }],
        }),
        "import"
      );
      const stored = db
        .select()
        .from(appMeta)
        .all()
        .find((row) => row.key === USER_PREFERENCES_META_KEY);
      expect(JSON.parse(stored!.value)).toEqual({ ...local, dailyGoal: "regular" });
    });
  });

  test("backup bookkeeping never changes the progress signature", async () => {
    await withRepo((repo) => {
      const before = repo.getProgressStateSignature();
      repo.setSnapshotSignature(before);
      repo.setRestoreIssue("corrupt");
      repo.setLastManualExportAtMs(1700000000000);
      expect(repo.getProgressStateSignature()).toBe(before);
    });
  });
});
