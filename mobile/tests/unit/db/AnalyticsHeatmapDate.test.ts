import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { AnalyticsRepository } from "../../../src/core/db/repositories";
import { countActiveDays } from "../../../src/core/db/repositories/activityStatsQueries";
import { DAILY_GOAL_XP } from "../../../src/core/config/dailyGoalOptions";
import { dailyActivity } from "../../../src/db/schema";

describe("AnalyticsRepository.getYearlyActivityHeatmap local date handling", () => {
  test("uses local calendar date rather than UTC ISO date around midnight", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new AnalyticsRepository(db as any);

    // Local 00:15 on 2026-06-15 (in positive UTC offsets like CEST, toISOString() would be 2026-06-14)
    const localMidnight = new Date(2026, 5, 15, 0, 15, 0);

    await db.insert(dailyActivity).values({
      dateIso: "2026-06-15",
      studySeconds: 240,
      reviewsCompleted: 12,
      lessonsCompleted: 1,
      xpEarned: 110,
    });

    const cells = repo.getYearlyActivityHeatmap(7, localMidnight);
    expect(cells).toHaveLength(7);
    expect(cells[0].dateIso).toBe("2026-06-09");
    expect(cells[6].dateIso).toBe("2026-06-15");
    expect(cells[6].xpEarned).toBe(110);
    expect(cells[6].intensity).toBeGreaterThan(0);
  });

  test("a day grows a green leaf once it reaches the lightest daily goal", async () => {
    const { db } = await createTestDrizzleDb();
    const repo = new AnalyticsRepository(db as any);
    const days = [0, DAILY_GOAL_XP.calm - 1, DAILY_GOAL_XP.calm, 60, 150, 300];
    await db
      .insert(dailyActivity)
      .values(
        days.map((xpEarned, i) => ({ dateIso: `2026-06-1${i}`, reviewsCompleted: 0, xpEarned }))
      );
    const cells = repo.getYearlyActivityHeatmap(days.length, new Date(2026, 5, 15));
    expect(cells.map((cell) => cell.intensity)).toEqual([0, 1, 2, 2, 3, 4]);
  });

  test("a day counts in the heatmap exactly when it counts for the streak", async () => {
    const { db } = await createTestDrizzleDb();
    const base = { studySeconds: 20, reviewsCompleted: 0, lessonsCompleted: 0, xpEarned: 0 };
    const days = [base, { ...base, lessonsCompleted: 1 }, { ...base, reviewsCompleted: 1 }];
    await db
      .insert(dailyActivity)
      .values(days.map((day, i) => ({ ...day, dateIso: `2026-06-1${i}` })));
    const cells = new AnalyticsRepository(db as any).getYearlyActivityHeatmap(
      days.length,
      new Date(2026, 5, 12)
    );
    expect(cells.map((cell) => cell.intensity)).toEqual([0, 1, 1]);
    expect(countActiveDays(db as any)).toBe(2);
  });
});
