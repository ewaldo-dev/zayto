import { eq } from "drizzle-orm";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { ProgressBackupRepository } from "../../../src/core/db/repositories/ProgressBackupRepository";
import {
  STREAK_MOMENT_META_KEY,
  StreakMomentRepository,
} from "../../../src/core/db/repositories/StreakMomentRepository";
import { appMeta, dailyActivity } from "../../../src/db/schema";

async function setup() {
  const { db } = await createTestDrizzleDb();
  const repo = new StreakMomentRepository(db as never);
  const store = (value: string) =>
    db.insert(appMeta).values({ key: STREAK_MOMENT_META_KEY, value }).run();
  const stored = () =>
    db.select().from(appMeta).where(eq(appMeta.key, STREAK_MOMENT_META_KEY)).all();
  return { db, repo, store, stored };
}

describe("StreakMomentRepository", () => {
  test("knows nothing before the first streak screen", async () => {
    const { repo } = await setup();
    expect(repo.getLastShownIso()).toBeNull();
  });

  test("keeps only the last day, under its own key", async () => {
    const { repo, stored } = await setup();
    repo.markShown("2027-01-19");
    repo.markShown("2027-01-20");
    expect(repo.getLastShownIso()).toBe("2027-01-20");
    expect(stored()).toEqual([{ key: "streak_moment_shown_on", value: "2027-01-20" }]);
  });

  test.each(["", "gisteren", "null", "2027-1-5", "2027-02-30", "2027-13-01", "2027-01-20T10:00"])(
    "reads the broken value %j as never shown, and recovers",
    async (value) => {
      const { repo, store } = await setup();
      store(value);
      expect(repo.getLastShownIso()).toBeNull();
      repo.markShown("2027-01-20");
      expect(repo.getLastShownIso()).toBe("2027-01-20");
    }
  );

  test("stays on this device: not in the copy, and untouched by an import", async () => {
    const { db, repo } = await setup();
    db.insert(dailyActivity)
      .values({ dateIso: "2027-01-20", studySeconds: 30, reviewsCompleted: 1, xpEarned: 8 })
      .run();
    repo.markShown("2027-01-20");
    const backup = new ProgressBackupRepository(db as never);
    const copy = backup.exportProgressSnapshot(1);
    expect(JSON.stringify(copy)).not.toContain(STREAK_MOMENT_META_KEY);
    backup.restoreProgressSnapshot(copy, "import");
    expect(repo.getLastShownIso()).toBe("2027-01-20");
  });

  test("starting over makes the next practice the first again", async () => {
    const { db, repo } = await setup();
    repo.markShown("2027-01-20");
    new ProgressBackupRepository(db as never).resetAllUserProgress();
    expect(repo.getLastShownIso()).toBeNull();
  });
});
