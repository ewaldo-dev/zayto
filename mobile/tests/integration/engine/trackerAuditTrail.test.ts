import { asc, eq } from "drizzle-orm";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { getDb } from "../../../src/db/client";
import {
  alphabetLetters,
  sentencePractice,
  srsCards,
  srsItemPillars,
  srsReviewLogs,
  words,
} from "../../../src/db/schema";
import { AnalyticsRepository } from "../../../src/core/db/repositories/AnalyticsRepository";
import { ProgressBackupRepository } from "../../../src/core/db/repositories/ProgressBackupRepository";
import { recordDialogueAttempt, recordExerciseAttempt } from "../../../src/engine/tracker";
import { writePillarsFromLogs } from "../../setup/srsFixtures";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));

type TestDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];
const FAR_FUTURE = 8_000_000_000_000;
const DAY_MS = 86_400_000;
let db: TestDb;
let nowMs: number;
let clock: jest.SpyInstance;

beforeEach(async () => {
  // Distinct timestamps, because rebuilding pillars orders answers by time.
  nowMs = 1_700_000_000_000;
  clock = jest.spyOn(Date, "now").mockImplementation(() => (nowMs += 1000));
  ({ db } = await createTestDrizzleDb());
  (getDb as unknown as jest.Mock).mockReturnValue(db);
});

afterEach(() => clock.mockRestore());

function pillarsOf(itemId: string): string[] {
  return db
    .select({ pillar: srsItemPillars.skillPillar })
    .from(srsItemPillars)
    .where(eq(srsItemPillars.itemId, itemId))
    .orderBy(asc(srsItemPillars.skillPillar))
    .all()
    .map((row) => row.pillar);
}

const answer = (
  skillPillar: "vocabulary" | "listening" | "serto_reading",
  isCorrect: boolean,
  isRetry = false,
  itemId = "w_1",
  itemType: "word" | "letter" = "word"
) =>
  recordExerciseAttempt({ itemId, itemType, skillPillar, isCorrect, isRetry, responseTimeMs: 900 });

describe("review audit trail", () => {
  test("logs every attempt with its type and item type", async () => {
    await answer("vocabulary", false);
    await answer("vocabulary", true, true);
    await answer("serto_reading", true, false, "letter_1", "letter");
    await recordDialogueAttempt(true, { sentenceId: "s_1", skillPillar: "listening" });

    const logs = db
      .select({
        itemId: srsReviewLogs.itemId,
        itemType: srsReviewLogs.itemType,
        attemptType: srsReviewLogs.attemptType,
        isCorrect: srsReviewLogs.isCorrect,
      })
      .from(srsReviewLogs)
      .orderBy(asc(srsReviewLogs.id))
      .all();
    expect(logs).toEqual([
      { itemId: "w_1", itemType: "word", attemptType: "scheduled", isCorrect: 0 },
      { itemId: "w_1", itemType: "word", attemptType: "retry", isCorrect: 1 },
      { itemId: "letter_1", itemType: "letter", attemptType: "scheduled", isCorrect: 1 },
      { itemId: "s_1", itemType: "sentence", attemptType: "contextual_practice", isCorrect: 1 },
    ]);
  });

  test("a scheduled mistake clears pillars, a retry neither adds nor clears them", async () => {
    await answer("vocabulary", true);
    await answer("vocabulary", true);
    await answer("listening", true);
    expect(pillarsOf("w_1")).toEqual(["listening", "vocabulary"]);

    await answer("serto_reading", false, true);
    await answer("serto_reading", true, true);
    expect(pillarsOf("w_1")).toEqual(["listening", "vocabulary"]);

    await answer("serto_reading", true, false, "w_other");
    nowMs += DAY_MS;
    await answer("serto_reading", false);
    expect(pillarsOf("w_1")).toEqual([]);
    expect(pillarsOf("w_other")).toEqual(["serto_reading"]);

    await answer("listening", true);
    const incremental = pillarsOf("w_1");
    expect(incremental).toEqual(["listening"]);
  });

  test("rebuilding from logs gives the pillars that were written answer by answer", async () => {
    await answer("vocabulary", true);
    nowMs += DAY_MS;
    await answer("listening", false);
    await answer("listening", true, true);
    await answer("serto_reading", true);
    const written = db.select().from(srsItemPillars).all();
    expect(written.map((row) => row.skillPillar)).toEqual(["serto_reading"]);
    writePillarsFromLogs(db);
    expect(db.select().from(srsItemPillars).all()).toEqual(written);
  });

  test("a correct retry adds no pillar or error date to the review queues or the export", async () => {
    db.insert(words)
      .values({
        id: "w_1",
        suraytLat: "x",
        suraytLatSearch: "x",
        suraytSerto: "x",
        suraytSertoUnvocalized: "x",
        partOfSpeech: "noun",
        translationNl: "x",
        translationEn: "x",
        translationDe: "x",
      })
      .run();
    db.insert(alphabetLetters)
      .values({
        id: "letter_1",
        orderSyriac: 1,
        orderLatin: 1,
        nameLat: "x",
        latinChar: "x",
        latinUpper: "X",
        phoneticValue: "x",
        sertoIsolated: "x",
      })
      .run();
    for (const [id, type] of [
      ["w_1", "word"],
      ["letter_1", "letter"],
    ] as const) {
      await answer("vocabulary", false, false, id, type);
      await answer("vocabulary", true, true, id, type);
      await answer("listening", false, true, id, type);
    }
    db.update(srsReviewLogs)
      .set({ reviewedAt: 5 })
      .where(eq(srsReviewLogs.attemptType, "scheduled"))
      .run();

    const analytics = new AnalyticsRepository(db as never);
    const [word] = analytics.getDueReviewQueue(10, FAR_FUTURE);
    expect(word).toMatchObject({ word: { id: "w_1" }, passedPillars: [] });
    const [letter] = analytics.getDueScriptReviewQueue(10, FAR_FUTURE);
    expect(letter).toMatchObject({ itemId: "letter_1", passedPillars: [], lastIncorrectAt: 5 });

    const { srsReviewLogs: exported } = new ProgressBackupRepository(db).exportProgressSnapshot(1);
    expect(exported.map((log) => [log.itemId, log.isCorrect])).toEqual([
      ["letter_1", 0],
      ["w_1", 0],
    ]);
  });
});

describe("sentence practice", () => {
  const step = (isCorrect: boolean, srsCardIsCorrect?: boolean, skipSrsCardUpdate = false) =>
    recordDialogueAttempt(isCorrect, {
      sentenceId: "s_1",
      skillPillar: "listening",
      srsCardIsCorrect,
      skipSrsCardUpdate,
    });
  const practice = () =>
    db
      .select({ streak: sentencePractice.correctStreak, lapses: sentencePractice.lapses })
      .from(sentencePractice)
      .all();

  test("a dialogue with one wrong step counts one lapse and writes no SRS card", async () => {
    await step(false, undefined, true);
    expect(practice()).toEqual([]);
    await step(true, false);
    expect(practice()).toEqual([{ streak: 0, lapses: 1 }]);
    await step(true, true);
    await step(true);
    expect(practice()).toEqual([{ streak: 2, lapses: 1 }]);
    await step(false);
    expect(practice()).toEqual([{ streak: 0, lapses: 2 }]);
    expect(db.select().from(srsCards).all()).toEqual([]);
    expect(db.select().from(srsItemPillars).all()).toEqual([]);
  });
});
