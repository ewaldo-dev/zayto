import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { AnalyticsRepository } from "../../../src/core/db/repositories";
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
});
