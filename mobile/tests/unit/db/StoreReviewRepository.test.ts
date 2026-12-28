import { appMeta, dailyActivity } from "../../../src/db/schema";
import {
  STORE_REVIEW_META_KEY,
  StoreReviewRepository,
} from "../../../src/core/db/repositories/StoreReviewRepository";
import { TrackerRepository } from "../../../src/core/db/repositories/TrackerRepository";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";

describe("StoreReviewRepository & TrackerRepository.countActiveLearningDays", () => {
  it("returns default state, handles corrupt JSON, and persists prompts and manual opens", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new StoreReviewRepository(db as any);

    expect(repo.getState()).toEqual({
      lastPromptedAtMs: null,
      promptCount: 0,
      manualReviewOpenedAtMs: null,
    });

    db.insert(appMeta)
      .values({ key: STORE_REVIEW_META_KEY, value: "{invalid-json" })
      .run();
    expect(repo.getState()).toEqual({
      lastPromptedAtMs: null,
      promptCount: 0,
      manualReviewOpenedAtMs: null,
    });

    expect(repo.recordPromptShown(1000)).toEqual({
      lastPromptedAtMs: 1000,
      promptCount: 1,
      manualReviewOpenedAtMs: null,
    });
    expect(repo.recordPromptShown(5000)).toEqual({
      lastPromptedAtMs: 5000,
      promptCount: 2,
      manualReviewOpenedAtMs: null,
    });

    expect(repo.recordManualReviewOpened(9000)).toEqual({
      lastPromptedAtMs: 9000,
      promptCount: 2,
      manualReviewOpenedAtMs: 9000,
    });
  });

  it("counts only unique active learning days in daily_activity", async () => {
    const { db } = await createTestDrizzleDb();
    const tracker = new TrackerRepository(db as any);

    expect(tracker.countActiveLearningDays()).toBe(0);

    db.insert(dailyActivity)
      .values([
        {
          dateIso: "2026-12-20",
          studySeconds: 30,
          reviewsCompleted: 0,
          lessonsCompleted: 0,
          xpEarned: 0,
        },
        {
          dateIso: "2026-12-21",
          studySeconds: 120,
          reviewsCompleted: 0,
          lessonsCompleted: 1,
          xpEarned: 15,
        },
        {
          dateIso: "2026-12-22",
          studySeconds: 60,
          reviewsCompleted: 3,
          lessonsCompleted: 0,
          xpEarned: 0,
        },
        {
          dateIso: "2026-12-23",
          studySeconds: 20,
          reviewsCompleted: 0,
          lessonsCompleted: 0,
          xpEarned: 5,
        },
      ])
      .run();

    expect(tracker.countActiveLearningDays()).toBe(3);
  });
});
