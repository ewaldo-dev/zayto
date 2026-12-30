import { isoDaysAgo, setupTrackerDb as setupDb, todayIso } from "../../setup/trackerHarness";
import { dailyActivity } from "../../../src/db/schema";
import {
  recordLessonCompletion,
  recordSpeakingPractice,
  syncUserStatsFromDb,
} from "../../../src/engine/tracker";
import { TrackerRepository } from "../../../src/core/db/repositories";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("../../../src/db/client", () => ({
  getDb: jest.fn(),
}));

describe("study activity and streaks (in-memory sql.js)", () => {
  test("books speaking and lesson completion activity", async () => {
    const db = await setupDb();

    await recordSpeakingPractice(5);
    useAppStore.getState().setSaveOfferArmed(false);
    await recordLessonCompletion(15, false);
    expect(useAppStore.getState().saveOfferArmed).toBe(false);
    await recordLessonCompletion(0);
    expect(useAppStore.getState().saveOfferArmed).toBe(true);

    const activity = db.select().from(dailyActivity).all();
    expect(activity).toHaveLength(1);
    expect(activity[0].xpEarned).toBe(20);
    expect(activity[0].reviewsCompleted).toBe(1);
    expect(activity[0].lessonsCompleted).toBe(2);
    expect(useAppStore.getState().totalXp).toBe(20);

    // A failed session also drops an offer that was still waiting.
    await recordLessonCompletion(0, false);
    expect(useAppStore.getState().saveOfferArmed).toBe(false);
  });

  test("computes streaks with gaps, longest history and current day handling", async () => {
    const db = await setupDb();
    const repo = new TrackerRepository(db as any);

    const activeDays = [0, 1, 5, 6, 7, 8, 9];
    for (const offset of activeDays) {
      db.insert(dailyActivity)
        .values({
          dateIso: isoDaysAgo(offset),
          studySeconds: 30,
          reviewsCompleted: 1,
          lessonsCompleted: 0,
          xpEarned: 10,
        })
        .run();
    }

    const full = repo.getStatsSnapshot(todayIso());
    expect(full.totalXp).toBe(activeDays.length * 10);
    expect(full.todayXp).toBe(10);
    expect(full.currentStreak).toBe(2);
    expect(full.longestStreak).toBe(5);
    expect(full.lastActiveDateIso).toBe(todayIso());

    const quick = repo.getQuickStats(todayIso());
    expect(quick.currentStreak).toBe(2);
    expect(quick.longestStreak).toBe(2);

    // Yesterday only: still an active streak
    db.delete(dailyActivity).all();
    db.insert(dailyActivity)
      .values({
        dateIso: isoDaysAgo(1),
        studySeconds: 30,
        reviewsCompleted: 1,
        lessonsCompleted: 0,
        xpEarned: 10,
      })
      .run();

    expect(repo.getStatsSnapshot(todayIso()).currentStreak).toBe(1);

    // Two days ago only: streak is broken
    db.delete(dailyActivity).all();
    db.insert(dailyActivity)
      .values({
        dateIso: isoDaysAgo(2),
        studySeconds: 30,
        reviewsCompleted: 1,
        lessonsCompleted: 0,
        xpEarned: 10,
      })
      .run();

    expect(repo.getStatsSnapshot(todayIso()).currentStreak).toBe(0);
  });

  test("keeps the streak after a trip west, but ignores days further ahead", async () => {
    const db = await setupDb();
    const repo = new TrackerRepository(db as any);
    const addDays = (...days: string[]) =>
      days.forEach((dateIso) =>
        db
          .insert(dailyActivity)
          .values({
            dateIso,
            studySeconds: 30,
            reviewsCompleted: 1,
            lessonsCompleted: 0,
            xpEarned: 10,
          })
          .run()
      );

    // Practiced on 25 March in Tokyo; in New York it is still 24 March.
    addDays("2027-03-23", "2027-03-24", "2027-03-25");
    expect(repo.getStatsSnapshot("2027-03-24")).toMatchObject({ currentStreak: 3, todayXp: 10 });
    expect(repo.getQuickStats("2027-03-24").currentStreak).toBe(3);

    // A day booked with a wrong device clock may neither break the streak nor keep it alive.
    addDays("2030-01-01");
    expect(repo.getStatsSnapshot("2027-03-25")).toMatchObject({
      currentStreak: 3,
      longestStreak: 3,
      lastActiveDateIso: "2027-03-25",
    });
    expect(repo.getStatsSnapshot("2027-03-27").currentStreak).toBe(0);
  });

  test("counts a longer history than one batch of active days", async () => {
    const db = await setupDb();
    const repo = new TrackerRepository(db as any);

    for (let offset = 0; offset < 200; offset += 1) {
      db.insert(dailyActivity)
        .values({
          dateIso: isoDaysAgo(offset),
          studySeconds: 30,
          reviewsCompleted: 1,
          lessonsCompleted: 0,
          xpEarned: 5,
        })
        .run();
    }

    const full = repo.getStatsSnapshot(todayIso());
    expect(full.currentStreak).toBe(200);
    expect(full.longestStreak).toBe(200);

    const quick = repo.getQuickStats(todayIso());
    expect(quick.currentStreak).toBe(200);
    expect(quick.longestStreak).toBe(200);
  });

  test("keeps the stored longest streak during per-answer refreshes", async () => {
    const db = await setupDb();

    for (let offset = 3; offset <= 8; offset += 1) {
      db.insert(dailyActivity)
        .values({
          dateIso: isoDaysAgo(offset),
          studySeconds: 30,
          reviewsCompleted: 1,
          lessonsCompleted: 0,
          xpEarned: 5,
        })
        .run();
    }

    syncUserStatsFromDb();
    expect(useAppStore.getState().longestStreak).toBe(6);
    expect(useAppStore.getState().currentStreak).toBe(0);

    await recordSpeakingPractice(5);

    expect(useAppStore.getState().currentStreak).toBe(1);
    expect(useAppStore.getState().longestStreak).toBe(6);
  });

  test("preserves historical longestStreak when store is unhydrated before activity", async () => {
    const db = await setupDb();
    for (let d = 14; d >= 9; d -= 1) {
      db.insert(dailyActivity)
        .values({
          dateIso: isoDaysAgo(d),
          studySeconds: 60,
          reviewsCompleted: 1,
          lessonsCompleted: 0,
          xpEarned: 10,
        })
        .run();
    }

    expect(useAppStore.getState().longestStreak).toBe(0);
    await recordSpeakingPractice(5);

    expect(useAppStore.getState().currentStreak).toBe(1);
    expect(useAppStore.getState().longestStreak).toBe(6);
  });
});
