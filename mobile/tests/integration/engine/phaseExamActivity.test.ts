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
  test("books XP, correct answers and study time without touching any knowledge table", async () => {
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
      correctCount: 17,
      correctWordCount: 15,
      responseTimeMs: 90_000,
    });

    expect(db.select().from(dailyActivity).all()).toEqual([
      expect.objectContaining({
        dateIso: todayIso(),
        reviewsCompleted: 17,
        lessonsCompleted: 0,
        xpEarned: 120,
        studySeconds: 90,
      }),
    ]);
    expect(useAppStore.getState().totalXp).toBe(120);
    expect(readKnowledge()).toEqual(before);
  });

  test.each([
    ["only wrong answers", 0, false],
    ["one right dialogue answer", 1, true],
  ])("an exam with %s: %i correct, active day %s", async (_label, correctCount, isActive) => {
    const db = await setupDb();
    await recordPhaseExamActivity({ correctCount, correctWordCount: 0, responseTimeMs: 9000 });

    expect(db.select().from(dailyActivity).get()).toMatchObject({ studySeconds: 9, xpEarned: 0 });
    expect(useAppStore.getState().currentStreak).toBe(isActive ? 1 : 0);
    expect(new ReminderRepository(db as any).hasPracticedOn(new Date())).toBe(isActive);
  });

  test("an exam aborted before the first answer books nothing and keeps the reminder", async () => {
    const db = await setupDb();
    await recordPhaseExamActivity({ correctCount: 0, correctWordCount: 0, responseTimeMs: 0 });

    expect(db.select().from(dailyActivity).all()).toEqual([]);
    expect(useAppStore.getState().currentStreak).toBe(0);
    expect(new ReminderRepository(db as any).hasPracticedOn(new Date())).toBe(false);
  });
});
