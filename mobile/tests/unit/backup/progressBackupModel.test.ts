import {
  buildComparablePayloadFingerprint,
  hasBackupableState,
  hasRestoredLearningProgress,
  isBackupAllowlistedMetaKey,
  parseAndValidateProgressBackup,
  PROGRESS_BACKUP_SCHEMA_VERSION,
  ProgressBackupPayload,
  serializeProgressBackup,
} from "../../../src/core/backup/progressBackupModel";

function makeSamplePayload(overrides: Partial<ProgressBackupPayload> = {}): ProgressBackupPayload {
  return {
    schemaVersion: PROGRESS_BACKUP_SCHEMA_VERSION,
    exportedAtMs: 1700000000000,
    srsCards: [
      {
        itemId: "w_01",
        itemType: "word",
        status: "learning",
        easinessFactor: 2.5,
        stability: 1.2,
        difficulty: 4.5,
        intervalDays: 2,
        repetitions: 2,
        lapses: 0,
        correctStreak: 2,
        totalReviews: 2,
        totalCorrect: 2,
        avgResponseMs: 1400,
        lastReviewedAt: 1699999000000,
        nextReviewAt: 1700172800000,
        meaningQualified: 1,
      },
    ],
    srsReviewLogs: [
      {
        itemId: "w_01",
        skillPillar: "vocabulary",
        rating: 3,
        isCorrect: 1,
        responseTimeMs: 1400,
        reviewedAt: 1699999000000,
      },
    ],
    dailyActivity: [
      {
        dateIso: "2026-12-28",
        studySeconds: 120,
        reviewsCompleted: 5,
        lessonsCompleted: 1,
        xpEarned: 45,
      },
    ],
    examResults: [
      {
        examKey: "phase_script",
        examType: "script_phase",
        passed: 1,
        bestScore: 92,
        attempts: 1,
        needsRemediation: 0,
        remediationWordIdsJson: "[]",
        passedAt: 1699999000000,
      },
    ],
    studyMilestones: [
      {
        key: "script_lesson_script_01_letters_a",
        status: "completed",
        bestScore: 100,
        completedAt: 1699999000000,
      },
    ],
    speakingProgress: [
      {
        itemId: "w_01",
        itemKind: "word",
        status: "confident",
        attempts: 2,
        confidentCount: 1,
        pinned: 0,
        deferred: 0,
        lastPracticedAt: 1699999000000,
      },
    ],
    appMeta: [
      {
        key: "user_onboarding_prefs",
        value: JSON.stringify({ completed: true, legalAcceptedAt: "2026-12-28T10:00:00.000Z" }),
      },
      {
        key: "reading_bookmark:story_1",
        value: "3",
      },
    ],
    ...overrides,
  };
}

describe("progressBackupModel", () => {
  test("serializes compact JSON without indentation and round-trips cleanly", () => {
    const payload = makeSamplePayload();
    const raw = serializeProgressBackup(payload);

    expect(raw).not.toContain("\n");
    expect(raw).not.toContain("  ");

    const parsed = parseAndValidateProgressBackup(raw);
    expect(parsed).toEqual(payload);
  });

  test("computes identical comparable fingerprint when only exportedAtMs changes", () => {
    const p1 = makeSamplePayload({ exportedAtMs: 1700000000000 });
    const p2 = makeSamplePayload({ exportedAtMs: 1700009999999 });

    expect(buildComparablePayloadFingerprint(p1)).toBe(buildComparablePayloadFingerprint(p2));
  });

  test("rejects corrupt JSON and unsupported future schemaVersion gracefully", () => {
    expect(parseAndValidateProgressBackup("")).toBeNull();
    expect(parseAndValidateProgressBackup("{broken")).toBeNull();
    expect(
      parseAndValidateProgressBackup(
        JSON.stringify({ schemaVersion: PROGRESS_BACKUP_SCHEMA_VERSION + 1, exportedAtMs: 1 })
      )
    ).toBeNull();
  });

  test("filters malformed rows and non-allowlisted appMeta keys while keeping valid rows", () => {
    const raw = JSON.stringify({
      schemaVersion: 1,
      exportedAtMs: 1700000000000,
      srsCards: [
        { itemId: "w_good", itemType: "word", status: "review" },
        { itemId: "", itemType: "word" },
        null,
      ],
      srsReviewLogs: [
        { itemId: "w_good", skillPillar: "invalid_pillar", reviewedAt: 100 },
        { itemId: "w_good", skillPillar: "listening", reviewedAt: 200 },
      ],
      dailyActivity: [
        { dateIso: "bad-date", xpEarned: 10 },
        { dateIso: "2026-12-28", xpEarned: 20 },
      ],
      examResults: [{ examKey: "lesson_03", examType: "chapter", passed: 1 }],
      studyMilestones: [{ key: "m1", completedAt: 100 }],
      speakingProgress: [{ itemId: "w_good", itemKind: "word" }],
      appMeta: [
        { key: "content_version", value: "31" },
        { key: "cloud_backup_last_synced_at", value: "999" },
        { key: "reading_ex_progress:ex1", value: "{}" },
      ],
    });

    const parsed = parseAndValidateProgressBackup(raw);
    expect(parsed).not.toBeNull();
    expect(parsed?.srsCards).toHaveLength(1);
    expect(parsed?.srsCards[0].easinessFactor).toBe(2.5);
    expect(parsed?.srsReviewLogs).toHaveLength(1);
    expect(parsed?.dailyActivity).toHaveLength(1);
    expect(parsed?.examResults).toHaveLength(1);
    expect(parsed?.studyMilestones).toHaveLength(1);
    expect(parsed?.speakingProgress).toHaveLength(1);
    expect(parsed?.appMeta).toEqual([{ key: "reading_ex_progress:ex1", value: "{}" }]);
  });

  test("distinguishes completed-onboarding-only backup from actual learning progress", () => {
    const onboardingOnly = makeSamplePayload({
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
    });

    expect(hasBackupableState(onboardingOnly)).toBe(true);
    expect(hasRestoredLearningProgress(onboardingOnly)).toBe(false);

    const empty = makeSamplePayload({
      srsCards: [],
      srsReviewLogs: [],
      dailyActivity: [],
      examResults: [],
      studyMilestones: [],
      speakingProgress: [],
      appMeta: [],
    });
    expect(hasBackupableState(empty)).toBe(false);
    expect(hasRestoredLearningProgress(empty)).toBe(false);
  });

  test("excludes non-user and transient keys from allowlist", () => {
    expect(isBackupAllowlistedMetaKey("user_preferences")).toBe(true);
    expect(isBackupAllowlistedMetaKey("reading_bookmark:r1")).toBe(true);
    expect(isBackupAllowlistedMetaKey("reading_ex_progress:e1")).toBe(true);
    expect(isBackupAllowlistedMetaKey("cloud_backup_last_synced_at")).toBe(false);
    expect(isBackupAllowlistedMetaKey("welcome_back_pending")).toBe(false);
    expect(isBackupAllowlistedMetaKey("content_version")).toBe(false);
  });
});
