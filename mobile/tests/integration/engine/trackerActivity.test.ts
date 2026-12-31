import { isoDaysAgo, setupTrackerDb as setupDb, todayIso } from "../../setup/trackerHarness";
import { dailyActivity } from "../../../src/db/schema";
import {
  recordDialogueAttempt,
  recordExerciseAttempt,
  recordLessonCompletion,
  recordSpeakingPractice,
  recordStoryCompletionRewards,
  syncUserStatsFromDb,
} from "../../../src/engine/tracker";
import { TrackerRepository } from "../../../src/core/db/repositories";
import { ChapterStoryRepository } from "../../../src/core/db/repositories/ChapterStoryRepository";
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

  test("a story queues its level-up for the screen, without an XP toast", async () => {
    const db = await setupDb();
    useAppStore.setState({ pendingLevelUp: null, showLevelUpModal: false, xpGainEvent: null });
    const bookStory = (xpEarned: number) =>
      db
        .insert(dailyActivity)
        .values({ dateIso: isoDaysAgo(xpEarned), studySeconds: 0, xpEarned })
        .run();

    bookStory(25);
    recordStoryCompletionRewards();
    expect(useAppStore.getState()).toMatchObject({
      totalXp: 25,
      xpGainEvent: null,
      showLevelUpModal: false,
    });

    bookStory(90);
    recordStoryCompletionRewards();
    expect(useAppStore.getState()).toMatchObject({
      showLevelUpModal: false,
      xpGainEvent: null,
      pendingLevelUp: { fromLevel: 1, toLevel: 2 },
    });
    useAppStore.getState().dismissLevelUp();
  });

  test("reading a finished chapter story again keeps the streak", async () => {
    const db = await setupDb();
    const repo = new ChapterStoryRepository(db as never);
    repo.recordStoryCompletionWithXp("s1", 100, 25, isoDaysAgo(1));
    repo.recordStoryCompletionWithXp("s1", 100, 25);
    recordStoryCompletionRewards();
    expect(useAppStore.getState()).toMatchObject({
      practicedToday: true,
      currentStreak: 2,
      totalXp: 25,
    });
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

    // A day booked with a wrong device clock may neither break the streak nor keep it alive.
    addDays("2030-01-01");
    expect(repo.getStatsSnapshot("2027-03-25")).toMatchObject({
      currentStreak: 3,
      longestStreak: 3,
      lastActiveDateIso: "2027-03-25",
    });
    expect(repo.getStatsSnapshot("2027-03-27").currentStreak).toBe(0);
  });

  test("counts a long history", async () => {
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

  describe("what makes a day count", () => {
    const answer = (isCorrect: boolean, isRetry = false) =>
      recordExerciseAttempt({
        itemId: "w_day",
        skillPillar: "vocabulary",
        isCorrect,
        isRetry,
        responseTimeMs: 2000,
      });

    test("wrong answers alone do not, one correct retry does", async () => {
      await setupDb();
      await answer(false);
      await recordDialogueAttempt(false, { sentenceId: "s_day" });
      expect(useAppStore.getState()).toMatchObject({ currentStreak: 0, practicedToday: false });

      await answer(true, true);
      expect(useAppStore.getState()).toMatchObject({
        currentStreak: 1,
        practicedToday: true,
        todayXp: 0,
      });
    });

    test("a finished round does, whatever the score", async () => {
      await setupDb();
      await answer(false);
      await recordLessonCompletion(0, false);
      expect(useAppStore.getState()).toMatchObject({ currentStreak: 1, practicedToday: true });
    });

    test("days booked by an older app keep counting", async () => {
      const db = await setupDb();
      // The old app counted every answer, so this day may hold only mistakes.
      db.insert(dailyActivity)
        .values({
          dateIso: isoDaysAgo(1),
          studySeconds: 5,
          reviewsCompleted: 3,
          lessonsCompleted: 0,
          xpEarned: 0,
        })
        .run();
      syncUserStatsFromDb();
      expect(useAppStore.getState()).toMatchObject({ currentStreak: 1, practicedToday: false });
    });
  });

  test("a saved rest day covers a missed day and is not spent twice", async () => {
    const db = await setupDb();
    for (let offset = 2; offset <= 6; offset += 1) {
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
    const covered = { restDays: 0, coveredDates: [isoDaysAgo(1)] };
    syncUserStatsFromDb();
    syncUserStatsFromDb();
    expect(useAppStore.getState()).toMatchObject({ currentStreak: 5, ...covered });

    await recordSpeakingPractice(5);
    await recordSpeakingPractice(5);
    expect(useAppStore.getState()).toMatchObject({ currentStreak: 6, ...covered });
  });
});
