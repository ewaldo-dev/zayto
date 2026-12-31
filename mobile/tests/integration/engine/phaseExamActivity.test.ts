import { setupTrackerDb as setupDb, todayIso } from "../../setup/trackerHarness";
import { ReminderRepository } from "../../../src/core/db/repositories";
import {
  dailyActivity,
  sentencePractice,
  srsCards,
  srsItemPillars,
  srsReviewLogs,
} from "../../../src/db/schema";
import { recordPhaseExamActivity } from "../../../src/engine/tracker";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("../../../src/db/client", () => ({
  getDb: jest.fn(),
}));

describe("recordPhaseExamActivity", () => {
  test("books XP, questions and study time without touching any knowledge table", async () => {
    const db = await setupDb();
    db.insert(srsCards)
      .values({ itemId: "w1", itemType: "word", status: "learning", nextReviewAt: 5 })
      .run();
    const readKnowledge = () => [
      db.select().from(srsCards).all(),
      db.select().from(srsItemPillars).all(),
      db.select().from(srsReviewLogs).all(),
      db.select().from(sentencePractice).all(),
    ];
    const before = readKnowledge();

    await recordPhaseExamActivity({
      answeredCount: 20,
      correctWordCount: 15,
      responseTimeMs: 90_000,
    });

    expect(db.select().from(dailyActivity).all()).toEqual([
      expect.objectContaining({
        dateIso: todayIso(),
        reviewsCompleted: 20,
        lessonsCompleted: 0,
        xpEarned: 120,
        studySeconds: 90,
      }),
    ]);
    expect(useAppStore.getState().totalXp).toBe(120);
    expect(readKnowledge()).toEqual(before);
  });

  test("an exam with only wrong answers still makes the day active", async () => {
    const db = await setupDb();
    await recordPhaseExamActivity({ answeredCount: 3, correctWordCount: 0, responseTimeMs: 9000 });

    expect(useAppStore.getState().currentStreak).toBe(1);
    expect(new ReminderRepository(db as any).hasPracticedOn(new Date())).toBe(true);
  });

  test("an exam aborted before the first answer books nothing and keeps the reminder", async () => {
    const db = await setupDb();
    await recordPhaseExamActivity({ answeredCount: 0, correctWordCount: 0, responseTimeMs: 0 });

    expect(db.select().from(dailyActivity).all()).toEqual([]);
    expect(useAppStore.getState().currentStreak).toBe(0);
    expect(new ReminderRepository(db as any).hasPracticedOn(new Date())).toBe(false);
  });
});
