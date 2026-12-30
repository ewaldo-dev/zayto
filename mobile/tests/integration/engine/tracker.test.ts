import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { writePillarsFromLogs } from "../../setup/srsFixtures";
import {
  alphabetLetters,
  alphabetVowels,
  dailyActivity,
  sentencePractice,
  srsCards,
  srsItemPillars,
  srsReviewLogs,
} from "../../../src/db/schema";
import { getDb } from "../../../src/db/client";
import {
  recordExerciseAttempt,
  recordExerciseAttemptsBatch,
  recordDialogueAttempt,
  recordLessonCompletion,
  recordSpeakingPractice,
  syncUserStatsFromDb,
} from "../../../src/engine/tracker";
import { TrackerRepository } from "../../../src/core/db/repositories";
import { useAppStore } from "../../../src/store/useAppStore";
import { calculateNextSrsState } from "../../../src/engine/srs";
import { getSrsItemPolicy } from "../../../src/engine/srsItemPolicy";
import { AnalyticsRepository } from "../../../src/core/db/repositories/AnalyticsRepository";
import { queryStrongWordMastery } from "../../../src/core/db/repositories/srsCardQueries";

jest.mock("../../../src/db/client", () => ({
  getDb: jest.fn(),
}));

const mockedGetDb = getDb as unknown as jest.Mock;

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function todayIso(): string {
  return isoDaysAgo(0);
}

async function setupDb() {
  const { db } = await createTestDrizzleDb();
  mockedGetDb.mockReturnValue(db);
  useAppStore.setState({
    totalXp: 0,
    todayXp: 0,
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDateIso: null,
  });
  return db;
}

function seedMasteryReadyCard(itemId: string, itemType: "word" | "letter" | "vowel") {
  return {
    itemId,
    itemType,
    status: "review" as const,
    easinessFactor: 2.5,
    stability: 20,
    difficulty: 5,
    intervalDays: 30,
    repetitions: 5,
    lapses: 0,
    correctStreak: 3,
    totalReviews: 5,
    totalCorrect: 5,
    avgResponseMs: 2000,
    lastReviewedAt: 1_700_000_000_000,
    nextReviewAt: 1_700_000_000_000,
    meaningQualified: 1,
    archivedAt: null,
  };
}

const RETRY = {
  policy: getSrsItemPolicy("word"),
  attemptType: "retry",
  allowSameDayUpdate: false,
} as const;

/** Mastery status as the word and script screens read it right after an answer. */
const readWordMastery = (db: Awaited<ReturnType<typeof setupDb>>, itemId: string) =>
  queryStrongWordMastery(db, Date.now()).get(itemId);
const readLetterMastery = (db: Awaited<ReturnType<typeof setupDb>>, itemId: string) =>
  new AnalyticsRepository(db as never)
    .getScriptMasteryBreakdown()
    .allItems.find((item) => item.id === itemId)?.status;

describe("tracker persistence (in-memory sql.js)", () => {
  test("books XP per pillar and keeps consecutive attempts consistent", async () => {
    const db = await setupDb();

    const first = await recordExerciseAttempt({
      itemId: "w_1",
      skillPillar: "vocabulary",
      isCorrect: true,
      responseTimeMs: 2000,
    });
    expect(first.xpEarned).toBe(5);

    const second = await recordExerciseAttempt({
      itemId: "w_1",
      skillPillar: "serto_reading",
      isCorrect: true,
      responseTimeMs: 2000,
    });
    expect(second.xpEarned).toBe(8);
    expect(second.nextState.repetitions).toBe(2);

    const card = db.select().from(srsCards).all();
    expect(card).toHaveLength(1);
    expect(card[0].repetitions).toBe(2);
    expect(card[0].totalReviews).toBe(2);
    expect(card[0].meaningQualified).toBe(1);

    const logs = db.select().from(srsReviewLogs).all();
    expect(logs).toHaveLength(2);

    const activity = db.select().from(dailyActivity).all();
    expect(activity).toHaveLength(1);
    expect(activity[0].xpEarned).toBe(13);
    expect(activity[0].reviewsCompleted).toBe(2);

    expect(useAppStore.getState().totalXp).toBe(13);
  });

  test("rates correct answers as Good at any speed and still logs the response time", async () => {
    const db = await setupDb();
    const responseTimes = [100, 2400, 6500, 9100, 30_000];

    for (const responseTimeMs of responseTimes) {
      await recordExerciseAttempt({
        itemId: `w_${responseTimeMs}`,
        skillPillar: "vocabulary",
        isCorrect: true,
        responseTimeMs,
      });
    }

    const logs = db.select().from(srsReviewLogs).all();
    expect(logs.map((log) => log.rating)).toEqual([3, 3, 3, 3, 3]);
    expect(logs.map((log) => log.responseTimeMs)).toEqual(responseTimes);
    const card = db
      .select()
      .from(srsCards)
      .all()
      .find((row) => row.itemId === "w_9100");
    expect(card?.avgResponseMs).toBe(9100);
  });

  test("awards no XP for wrong answers and retries", async () => {
    const db = await setupDb();

    const wrong = await recordExerciseAttempt({
      itemId: "w_wrong",
      skillPillar: "vocabulary",
      isCorrect: false,
      responseTimeMs: 3000,
    });
    expect(wrong.xpEarned).toBe(0);

    const retry = await recordExerciseAttempt({
      itemId: "w_retry",
      skillPillar: "vocabulary",
      isCorrect: true,
      responseTimeMs: 1000,
      isRetry: true,
    });
    expect(retry.xpEarned).toBe(0);

    const activity = db.select().from(dailyActivity).all();
    expect(activity[0].xpEarned).toBe(0);
    expect(activity[0].reviewsCompleted).toBe(2);
  });

  test("a successful script retry restores repetitions without inflating streak, totals, or pillars", async () => {
    const db = await setupDb();
    const attempt = {
      itemId: "alpha_02_b",
      itemType: "letter" as const,
      skillPillar: "serto_reading" as const,
      responseTimeMs: 1200,
    };

    await recordExerciseAttempt({ ...attempt, isCorrect: false });
    const retry = await recordExerciseAttempt({ ...attempt, isCorrect: true, isRetry: true });

    expect(retry.nextState.status).toBe("learning");
    expect(retry.nextState.repetitions).toBe(1);
    expect(retry.nextState.correctStreak).toBe(0);
    expect(retry.nextState.intervalDays).toBe(1);
    expect(retry.nextState.totalReviews).toBe(1);
    expect(retry.nextState.totalCorrect).toBe(0);
    const card = db
      .select()
      .from(srsCards)
      .all()
      .find((row) => row.itemId === "alpha_02_b");
    expect(card?.repetitions).toBe(1);
    expect(card?.correctStreak).toBe(0);
    expect(card?.totalReviews).toBe(1);
    expect(card?.totalCorrect).toBe(0);
    // The retry is logged for analysis, but proves no pillar.
    const logs = db.select().from(srsReviewLogs).all();
    expect(logs.map((log) => [log.attemptType, log.isCorrect])).toEqual([
      ["scheduled", 0],
      ["retry", 1],
    ]);
    expect(db.select().from(srsItemPillars).all()).toHaveLength(0);
  });

  test("failed retry stays lapsed and retry never downgrades a non-lapsed card", () => {
    const lapsedCard = {
      ...seedMasteryReadyCard("w_lapsed", "word"),
      status: "learning" as const,
      intervalDays: 0,
      repetitions: 0,
      lapses: 1,
      correctStreak: 0,
      totalReviews: 2,
      totalCorrect: 1,
      nextReviewAt: 1_700_000_600_000,
    };
    const failedRetry = calculateNextSrsState({
      card: lapsedCard,
      ...RETRY,
      rating: 1,
      responseTimeMs: 1500,
      nowMs: 1_700_000_000_000,
    });
    expect(failedRetry.status).toBe("learning");
    expect(failedRetry.intervalDays).toBe(0);
    expect(failedRetry.repetitions).toBe(0);
    expect(failedRetry.totalReviews).toBe(2);
    expect(failedRetry.totalCorrect).toBe(1);
    expect(failedRetry.nextReviewAt).toBe(1_700_000_600_000);

    const healthyCard = {
      ...seedMasteryReadyCard("w_healthy", "word"),
      status: "review" as const,
      intervalDays: 7,
      repetitions: 2,
      nextReviewAt: 1_700_600_000_000,
    };
    const healthyRetry = calculateNextSrsState({
      card: healthyCard,
      ...RETRY,
      rating: 3,
      responseTimeMs: 1200,
      nowMs: 1_700_000_000_000,
    });
    expect(healthyRetry.status).toBe("review");
    expect(healthyRetry.intervalDays).toBe(7);
    expect(healthyRetry.nextReviewAt).toBe(1_700_600_000_000);
  });

  test("a same-session word retry uses the same non-inflating recovery rule", async () => {
    await setupDb();
    await recordExerciseAttempt({
      itemId: "w_retry_rule",
      skillPillar: "vocabulary",
      isCorrect: false,
      responseTimeMs: 3000,
    });
    const retry = await recordExerciseAttempt({
      itemId: "w_retry_rule",
      skillPillar: "vocabulary",
      isCorrect: true,
      responseTimeMs: 1200,
      isRetry: true,
    });
    expect(retry.nextState.status).toBe("learning");
    expect(retry.nextState.repetitions).toBe(1);
    expect(retry.nextState.correctStreak).toBe(0);
    expect(retry.nextState.intervalDays).toBe(1);
    expect(retry.nextState.totalReviews).toBe(1);
    expect(retry.nextState.totalCorrect).toBe(0);
  });

  test("applyExerciseAttemptsBatch processes duplicate itemIds sequentially in one transaction", async () => {
    const db = await setupDb();
    await recordExerciseAttemptsBatch([
      {
        itemId: "vowel_surayt_06",
        itemType: "vowel",
        skillPillar: "serto_reading",
        isCorrect: true,
        responseTimeMs: 1200,
      },
      {
        itemId: "vowel_surayt_06",
        itemType: "vowel",
        skillPillar: "serto_reading",
        isCorrect: true,
        responseTimeMs: 1200,
      },
      {
        itemId: "vowel_surayt_06",
        itemType: "vowel",
        skillPillar: "serto_reading",
        isCorrect: true,
        responseTimeMs: 1200,
      },
    ]);

    const card = db
      .select()
      .from(srsCards)
      .all()
      .find((row) => row.itemId === "vowel_surayt_06");
    expect(card?.repetitions).toBe(3);
    expect(card?.totalReviews).toBe(3);
    expect(card?.totalCorrect).toBe(3);
    expect(card?.status).toBe("review");
    expect(db.select().from(srsReviewLogs).all()).toHaveLength(3);
  });

  test("rolls the whole attempt back when card computation fails", async () => {
    const db = await setupDb();
    const repo = new TrackerRepository(db as any);

    expect(() =>
      repo.applyExerciseAttempt(
        {
          itemId: "w_boom",
          skillPillar: "vocabulary",
          rating: 4,
          isCorrect: true,
          responseTimeMs: 1500,
          nowMs: 1_700_000_000_000,
          todayIso: todayIso(),
          xpEarned: 5,
          studySeconds: 3,
        },
        () => {
          throw new Error("compute failed");
        }
      )
    ).toThrow("compute failed");

    expect(db.select().from(srsCards).all()).toHaveLength(0);
    expect(db.select().from(srsReviewLogs).all()).toHaveLength(0);
    expect(db.select().from(dailyActivity).all()).toHaveLength(0);
  });

  test("keeps a word on review until three distinct pillars passed", async () => {
    const db = await setupDb();
    db.insert(srsCards).values(seedMasteryReadyCard("w_gate", "word")).run();
    db.insert(srsReviewLogs)
      .values([
        {
          itemId: "w_gate",
          skillPillar: "vocabulary",
          rating: 4,
          isCorrect: 1,
          responseTimeMs: 1500,
          reviewedAt: 1_700_000_000_000,
        },
        {
          itemId: "w_gate",
          skillPillar: "serto_reading",
          rating: 4,
          isCorrect: 1,
          responseTimeMs: 1500,
          reviewedAt: 1_700_000_000_000,
        },
      ])
      .run();
    writePillarsFromLogs(db);

    await recordExerciseAttempt({
      itemId: "w_gate",
      skillPillar: "vocabulary",
      isCorrect: true,
      responseTimeMs: 1500,
    });
    expect(readWordMastery(db, "w_gate")).toBe("almost_mastered");

    await recordExerciseAttempt({
      itemId: "w_gate",
      skillPillar: "listening",
      isCorrect: true,
      responseTimeMs: 1500,
    });
    expect(readWordMastery(db, "w_gate")).toBe("mastered");
  });

  test("lets base script letters master with two passed pillars", async () => {
    const db = await setupDb();
    db.insert(alphabetLetters)
      .values({
        id: "letter_gate",
        orderSyriac: 2,
        orderLatin: 2,
        nameLat: "Beṯ",
        latinChar: "b",
        latinUpper: "B",
        phoneticValue: "b",
        sertoIsolated: "ܒ",
        isVariant: 0,
      })
      .run();
    db.insert(srsCards).values(seedMasteryReadyCard("letter_gate", "letter")).run();
    db.insert(srsReviewLogs)
      .values({
        itemId: "letter_gate",
        skillPillar: "serto_reading",
        rating: 4,
        isCorrect: 1,
        responseTimeMs: 1500,
        reviewedAt: 1_700_000_000_000,
      })
      .run();
    writePillarsFromLogs(db);

    await recordExerciseAttempt({
      itemId: "letter_gate",
      itemType: "letter",
      skillPillar: "serto_reading",
      isCorrect: true,
      responseTimeMs: 1500,
    });
    expect(readLetterMastery(db, "letter_gate")).toBe("almost_mastered");

    await recordExerciseAttempt({
      itemId: "letter_gate",
      itemType: "letter",
      skillPillar: "listening",
      isCorrect: true,
      responseTimeMs: 1500,
    });

    expect(readLetterMastery(db, "letter_gate")).toBe("mastered");
  });

  test("lets variants and vowels master with their single runtime pillar", async () => {
    const db = await setupDb();
    db.insert(alphabetVowels)
      .values({
        id: "vowel_gate",
        orderIndex: 1,
        system: "surayt",
        nameLat: "Pthoho",
        latinValue: "a",
        symbolSerto: "\u0730",
      })
      .run();
    db.insert(srsCards).values(seedMasteryReadyCard("vowel_gate", "vowel")).run();
    db.insert(srsReviewLogs)
      .values({
        itemId: "vowel_gate",
        skillPillar: "serto_reading",
        rating: 4,
        isCorrect: 1,
        responseTimeMs: 1500,
        reviewedAt: 1_700_000_000_000,
      })
      .run();
    writePillarsFromLogs(db);

    await recordExerciseAttempt({
      itemId: "vowel_gate",
      itemType: "vowel",
      skillPillar: "serto_reading",
      isCorrect: true,
      responseTimeMs: 1500,
    });
    expect(readLetterMastery(db, "vowel_gate")).toBe("mastered");

    db.insert(alphabetLetters)
      .values({
        id: "letter_variant",
        orderSyriac: 3,
        orderLatin: 3,
        nameLat: "Beṯ (zacht: v)",
        latinChar: "v",
        latinUpper: "V",
        phoneticValue: "v",
        sertoIsolated: "ܒ݂",
        isVariant: 1,
      })
      .run();
    db.insert(srsCards).values(seedMasteryReadyCard("letter_variant", "letter")).run();
    db.insert(srsReviewLogs)
      .values({
        itemId: "letter_variant",
        skillPillar: "serto_reading",
        rating: 4,
        isCorrect: 1,
        responseTimeMs: 1500,
        reviewedAt: 1_700_000_000_000,
      })
      .run();
    writePillarsFromLogs(db);
    await recordExerciseAttempt({
      itemId: "letter_variant",
      itemType: "letter",
      skillPillar: "serto_reading",
      isCorrect: true,
      responseTimeMs: 1500,
    });
    expect(readLetterMastery(db, "letter_variant")).toBe("mastered");
  });

  test("does not promote a script card at the old 14-day three-streak threshold", async () => {
    const db = await setupDb();
    db.insert(alphabetLetters)
      .values({
        id: "letter_low",
        orderSyriac: 2,
        orderLatin: 2,
        nameLat: "Beṯ",
        latinChar: "b",
        latinUpper: "B",
        phoneticValue: "b",
        sertoIsolated: "ܒ",
        isVariant: 0,
      })
      .run();
    db.insert(srsCards)
      .values({
        ...seedMasteryReadyCard("letter_low", "letter"),
        status: "review",
        stability: 14,
        lastReviewedAt: Date.now() - 86_400_000,
        intervalDays: 14,
        repetitions: 3,
        correctStreak: 2,
      })
      .run();
    db.insert(srsReviewLogs)
      .values({
        itemId: "letter_low",
        skillPillar: "serto_reading",
        rating: 4,
        isCorrect: 1,
        responseTimeMs: 1500,
        reviewedAt: 1_700_000_000_000,
      })
      .run();
    writePillarsFromLogs(db);
    await recordExerciseAttempt({
      itemId: "letter_low",
      itemType: "letter",
      skillPillar: "listening",
      isCorrect: true,
      responseTimeMs: 1500,
    });
    expect(readLetterMastery(db, "letter_low")).toBe("review");
  });

  test("logs dialogue attempts, updates sentence practice and honours skipSrsCardUpdate", async () => {
    const db = await setupDb();

    const xp = await recordDialogueAttempt(true, {
      sentenceId: "sent_1",
      responseTimeMs: 2000,
      skillPillar: "listening",
    });
    expect(xp).toBe(10);

    const practice = db.select().from(sentencePractice).all();
    expect(practice).toHaveLength(1);
    expect(practice[0]).toMatchObject({ sentenceId: "sent_1", correctStreak: 1, lapses: 0 });

    await recordDialogueAttempt(true, {
      sentenceId: "sent_1",
      responseTimeMs: 2000,
      skillPillar: "grammar_roots",
      skipSrsCardUpdate: true,
    });

    expect(db.select().from(sentencePractice).all()).toEqual(practice);
    expect(db.select().from(srsCards).all()).toHaveLength(0);
    expect(db.select().from(srsReviewLogs).all()).toHaveLength(2);
  });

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

  test("recomputes the same card state as the pure SRS model", async () => {
    const db = await setupDb();

    const seeded = {
      itemId: "w_pure",
      itemType: "word" as const,
      status: "learning" as const,
      easinessFactor: 2.5,
      stability: 1,
      difficulty: 5,
      intervalDays: 1,
      repetitions: 1,
      lapses: 0,
      correctStreak: 1,
      totalReviews: 1,
      totalCorrect: 1,
      avgResponseMs: 2000,
      lastReviewedAt: 1_700_000_000_000,
      nextReviewAt: 1_700_000_000_000,
      meaningQualified: 1,
      archivedAt: null,
    };
    db.insert(srsCards).values(seeded).run();

    const nowMs = Date.now();
    const result = await recordExerciseAttempt({
      itemId: "w_pure",
      skillPillar: "vocabulary",
      isCorrect: true,
      responseTimeMs: 2000,
      explicitRating: 3,
    });

    const expected = calculateNextSrsState({
      card: seeded,
      policy: getSrsItemPolicy("word"),
      attemptType: "scheduled",
      allowSameDayUpdate: false,
      rating: 3,
      responseTimeMs: 2000,
      nowMs,
    });

    expect(result.nextState.repetitions).toBe(expected.repetitions);
    expect(result.nextState.status).toBe(expected.status);
    expect(result.nextState.intervalDays).toBe(expected.intervalDays);
  });

  test("logs help as Hard, and only for a correct answer", async () => {
    const db = await setupDb();
    const attempt = { skillPillar: "listening" as const, responseTimeMs: 900, wasAssisted: true };
    await recordExerciseAttempt({ ...attempt, itemId: "w_help_ok", isCorrect: true });
    await recordExerciseAttempt({ ...attempt, itemId: "w_help_wrong", isCorrect: false });
    const logs = db.select().from(srsReviewLogs).all();
    expect(logs.map((log) => [log.itemId, log.rating])).toEqual([
      ["w_help_ok", 2],
      ["w_help_wrong", 1],
    ]);
  });
});
