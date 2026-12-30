import { asc, eq } from "drizzle-orm";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { writePillarsFromLogs } from "../../setup/srsFixtures";
import { getDb } from "../../../src/db/client";
import {
  dailyActivity,
  srsCards,
  srsItemPillars,
  srsReviewLogs,
  SkillPillar,
} from "../../../src/db/schema";
import {
  recordExerciseAttempt,
  recordExerciseAttemptsBatch,
  RecordExerciseParams,
} from "../../../src/engine/tracker";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));

type TestDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];
const DAY_MS = 86_400_000;
let db: TestDb;
let nowMs: number;
let clock: jest.SpyInstance;

beforeEach(async () => {
  ({ db } = await createTestDrizzleDb());
  (getDb as unknown as jest.Mock).mockReturnValue(db);
  nowMs = new Date(2026, 5, 10, 12, 0).getTime();
  clock = jest.spyOn(Date, "now").mockImplementation(() => (nowMs += 1));
});

afterEach(() => clock.mockRestore());

const attempt = (
  isCorrect: boolean,
  overrides: Partial<RecordExerciseParams> = {}
): RecordExerciseParams => ({
  itemId: "w_1",
  skillPillar: "vocabulary",
  isCorrect,
  responseTimeMs: 900,
  ...overrides,
});
const answer = (isCorrect: boolean, overrides?: Partial<RecordExerciseParams>) =>
  recordExerciseAttempt(attempt(isCorrect, overrides));
const readCard = () => db.select().from(srsCards).where(eq(srsCards.itemId, "w_1")).get()!;
const readLogs = () => db.select().from(srsReviewLogs).orderBy(asc(srsReviewLogs.id)).all();
const attemptTypes = () => readLogs().map((log) => log.attemptType);
const readPillars = () =>
  db
    .select()
    .from(srsItemPillars)
    .all()
    .map((row) => row.skillPillar)
    .sort();

function insertStableCard(stability: number): void {
  db.insert(srsCards)
    .values({
      itemId: "w_1",
      status: "review",
      stability,
      difficulty: 5,
      intervalDays: stability,
      repetitions: 6,
      correctStreak: 6,
      totalReviews: 6,
      totalCorrect: 6,
      lastReviewedAt: nowMs - stability * DAY_MS,
      nextReviewAt: nowMs,
      meaningQualified: 1,
    })
    .run();
}

describe("one planned review per item per local day", () => {
  test("two correct lesson steps on day one count as one review", async () => {
    await answer(true);
    await answer(true, { skillPillar: "serto_reading" });
    expect(attemptTypes()).toEqual(["scheduled", "extra_practice"]);
    expect(readCard()).toMatchObject({
      status: "review",
      repetitions: 2,
      correctStreak: 2,
      intervalDays: 3,
      totalReviews: 2,
    });
    expect(readPillars()).toEqual(["serto_reading", "vocabulary"]);
  });

  test("an exam batch plans a repeated item once", async () => {
    await recordExerciseAttemptsBatch([attempt(true), attempt(true), attempt(false)]);
    expect(attemptTypes()).toEqual(["scheduled", "extra_practice", "extra_practice"]);
    expect(readCard()).toMatchObject({ lapses: 0, intervalDays: 1, correctStreak: 0 });
    expect(readCard().stability).toBeCloseTo(3.173, 6);
  });

  test("an answer after midnight is a new planned review", async () => {
    nowMs = new Date(2026, 5, 10, 23, 50).getTime();
    await answer(true);
    nowMs = new Date(2026, 5, 11, 0, 10).getTime();
    await answer(true);
    expect(attemptTypes()).toEqual(["scheduled", "scheduled"]);
    expect(readCard().stability).toBeCloseTo(3.2118, 3);
  });

  test("retries never move the planned review, however often they fail", async () => {
    await answer(false);
    const planned = readCard();
    for (let i = 0; i < 5; i += 1) await answer(false, { isRetry: true });
    await answer(true, { isRetry: true });
    const { repetitions, meaningQualified, avgResponseMs, ...rest } = readCard();
    expect(planned).toMatchObject(rest);
    expect(repetitions).toBe(1);
    expect(meaningQualified).toBe(1);
    expect(attemptTypes()).toEqual(["scheduled", ...Array(6).fill("retry")]);
  });
});

describe("mistakes", () => {
  const provePillars = (...pillars: SkillPillar[]) => {
    db.insert(srsReviewLogs)
      .values(
        pillars.map((skillPillar) => ({
          itemId: "w_1",
          skillPillar,
          rating: 3,
          isCorrect: 1,
          responseTimeMs: 900,
          reviewedAt: nowMs - DAY_MS,
        }))
      )
      .run();
    writePillarsFromLogs(db);
  };

  test("an extra mistake drops only its own pillar, a planned mistake drops all", async () => {
    insertStableCard(100);
    provePillars("vocabulary", "listening", "serto_reading");
    await answer(true);
    const { stability } = readCard();
    await answer(false, { skillPillar: "listening" });
    expect(readCard()).toMatchObject({ stability, lapses: 0, intervalDays: 1 });
    expect(readPillars()).toEqual(["serto_reading", "vocabulary"]);

    nowMs += DAY_MS;
    await answer(false, { skillPillar: "listening" });
    expect(readCard().lapses).toBe(1);
    expect(readPillars()).toEqual([]);
  });

  test("a rebuild from the logs always gives the pillars that live answers left", async () => {
    let seed = 7;
    const next = (limit: number) => (seed = (seed * 48_271) % 2_147_483_647) % limit;
    const pillars: SkillPillar[] = ["vocabulary", "listening", "serto_reading"];
    for (let i = 0; i < 300; i += 1) {
      if (next(3) === 0) nowMs += DAY_MS;
      await answer(next(4) > 0, { skillPillar: pillars[next(3)], isRetry: next(5) === 0 });
      const live = db.select().from(srsItemPillars).orderBy(asc(srsItemPillars.skillPillar)).all();
      writePillarsFromLogs(db);
      expect(
        db.select().from(srsItemPillars).orderBy(asc(srsItemPillars.skillPillar)).all()
      ).toEqual(live);
    }
  });
});

describe("extra practice on the same day", () => {
  /** Answers `perDay` times at noon for two weeks and returns the final card. */
  const practiseDaily = async (itemId: string, perDay: number) => {
    const noon = new Date(2026, 5, 10, 12, 0).getTime();
    for (let day = 0; day < 14; day += 1) {
      nowMs = noon + day * DAY_MS;
      for (let i = 0; i < perDay; i += 1) {
        await answer(true, { itemId, itemType: "vowel", skillPillar: "serto_reading" });
      }
    }
    return db.select().from(srsCards).where(eq(srsCards.itemId, itemId)).get()!;
  };

  test("two correct answers a day plan the same as one", async () => {
    const once = await practiseDaily("v_once", 1);
    const twice = await practiseDaily("v_twice", 2);
    expect(twice.stability).toBeCloseTo(once.stability, 2);
    expect(twice.intervalDays).toBe(once.intervalDays);
    expect(twice.repetitions).toBe(28);
  });

  test("a correct answer after a mistake keeps the word due tomorrow", async () => {
    insertStableCard(100);
    await answer(true);
    await answer(false);
    const dueAt = readCard().nextReviewAt;
    expect(dueAt - nowMs).toBeLessThanOrEqual(DAY_MS);
    await answer(true);
    await answer(true);
    expect(readCard()).toMatchObject({ nextReviewAt: dueAt, intervalDays: 1 });
  });
});

describe("audit log", () => {
  test("stores the memory before and after each answer", async () => {
    await answer(true);
    nowMs += 3 * DAY_MS;
    await answer(true);
    await answer(true, { isRetry: true });
    const [first, second, retry] = readLogs();
    expect(first).toMatchObject({
      elapsedDays: null,
      stabilityBefore: 0,
      intervalDaysBefore: 0,
      intervalDaysAfter: 3,
    });
    expect(first.stabilityAfter).toBeCloseTo(3.173, 6);
    expect(second.elapsedDays).toBeCloseTo(3, 4);
    expect(second.stabilityBefore).toBe(first.stabilityAfter);
    expect(second.difficultyBefore).toBe(first.difficultyAfter);
    expect(second.stabilityAfter).toBeCloseTo(10.7389, 2);
    expect(retry.stabilityAfter).toBe(second.stabilityAfter);
    expect(retry.intervalDaysAfter).toBe(second.intervalDaysAfter);
  });

  test("a failing write rolls back card, log, pillars and activity", async () => {
    await answer(true);
    const before = [readCard(), readLogs(), readPillars(), db.select().from(dailyActivity).all()];
    db.run("DROP TABLE daily_activity");
    await expect(answer(true)).rejects.toThrow();
    expect([readCard(), readLogs(), readPillars()]).toEqual(before.slice(0, 3));
  });
});
