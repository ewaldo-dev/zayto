import { eq } from "drizzle-orm";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { getDb } from "../../../src/db/client";
import { alphabetLetters, appMeta, srsCards, srsReviewLogs, words } from "../../../src/db/schema";
import { MissedWordsRepository } from "../../../src/core/db/repositories/MissedWordsRepository";
import { ProgressBackupRepository } from "../../../src/core/db/repositories/ProgressBackupRepository";
import { recordExerciseAttempt, RecordExerciseParams } from "../../../src/engine/tracker";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));

type TestDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];
let db: TestDb;
let repo: MissedWordsRepository;
let nowMs: number;
let clock: jest.SpyInstance;

const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 5, day, hour, minute).getTime();

beforeEach(async () => {
  ({ db } = await createTestDrizzleDb());
  (getDb as unknown as jest.Mock).mockReturnValue(db);
  repo = new MissedWordsRepository(db as never);
  nowMs = at(10, 12);
  clock = jest.spyOn(Date, "now").mockImplementation(() => (nowMs += 1));
  db.insert(words)
    .values(
      ["w_1", "w_2", "w_3"].map((id) => ({
        id,
        suraytLat: id,
        suraytLatSearch: id,
        suraytSerto: "x",
        suraytSertoUnvocalized: "x",
        partOfSpeech: "noun",
        translationNl: "x",
        translationEn: "x",
        translationDe: "x",
      }))
    )
    .run();
});

afterEach(() => clock.mockRestore());

const answer = (itemId: string, isCorrect: boolean, extra: Partial<RecordExerciseParams> = {}) =>
  recordExerciseAttempt({
    itemId,
    skillPillar: "vocabulary",
    isCorrect,
    responseTimeMs: 900,
    ...extra,
  });
const readCard = (id: string) => db.select().from(srsCards).where(eq(srsCards.itemId, id)).get();

describe("words missed today", () => {
  test("a mistake repaired by the retry inside a lesson stays open", async () => {
    await answer("w_1", false);
    await answer("w_1", true, { isRetry: true });
    await answer("w_2", true);
    expect(repo.getMissedTodayIds()).toEqual(["w_1"]);
  });

  test("a later planned or extra correct answer closes the mistake", async () => {
    await answer("w_1", false);
    await answer("w_1", true);
    expect(repo.getMissedTodayIds()).toEqual([]);
  });

  test("a correct answer on another skill leaves the mistake open", async () => {
    await answer("w_1", false);
    await answer("w_1", true, { skillPillar: "listening" });
    expect(repo.getMissedToday()).toEqual([{ wordId: "w_1", skillPillar: "vocabulary" }]);
    await answer("w_1", true);
    expect(repo.getMissedTodayIds()).toEqual([]);
  });

  test("of several open skills the newest mistake counts", async () => {
    await answer("w_1", false);
    await answer("w_1", false, { skillPillar: "listening" });
    expect(repo.getMissedToday()).toEqual([{ wordId: "w_1", skillPillar: "listening" }]);
  });

  test("a lesson that asks a word again in another way keeps Start and summary equal", async () => {
    const summary: string[] = [];
    for (const [id, isCorrect] of [
      ["w_1", false],
      ["w_2", true],
      ["w_3", false],
    ] as const) {
      await answer(id, isCorrect);
      if (!isCorrect) summary.push(id);
    }
    for (const id of ["w_1", "w_2", "w_3"]) await answer(id, true, { skillPillar: "listening" });
    expect(repo.getMissedTodayIds().sort()).toEqual(summary.sort());
  });

  test("the list is complete beyond one round", async () => {
    const ids = Array.from({ length: 12 }, (_, i) => `many_${i}`);
    db.insert(words)
      .values(
        ids.map((id) => ({
          id,
          suraytLat: id,
          suraytLatSearch: id,
          suraytSerto: "x",
          suraytSertoUnvocalized: "x",
          partOfSpeech: "noun",
          translationNl: "x",
          translationEn: "x",
          translationDe: "x",
        }))
      )
      .run();
    for (const id of ids) await answer(id, false);
    expect(repo.getMissedToday()).toHaveLength(12);
  });

  test("a card without its word is left out", async () => {
    await answer("w_1", false);
    db.delete(words).where(eq(words.id, "w_1")).run();
    expect(repo.getMissedTodayIds()).toEqual([]);
  });

  test("the newest mistake comes first", async () => {
    await answer("w_1", false);
    await answer("w_2", false);
    expect(repo.getMissedTodayIds()).toEqual(["w_2", "w_1"]);
  });

  test("the day follows the local midnight of the review log", async () => {
    nowMs = at(10, 23, 59);
    await answer("w_1", false);
    expect(repo.getMissedTodayIds(at(10, 23, 59) + 30_000)).toEqual(["w_1"]);
    expect(repo.getMissedTodayIds(at(11, 0))).toEqual([]);
  });

  test("letters, sentence practice, and archived words are left out", async () => {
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
    await answer("letter_1", false, { itemType: "letter" });
    await answer("w_2", true);
    db.insert(srsReviewLogs)
      .values({
        itemId: "w_2",
        skillPillar: "vocabulary",
        rating: 1,
        isCorrect: 0,
        responseTimeMs: 1,
        reviewedAt: nowMs + 1,
        attemptType: "contextual_practice",
      })
      .run();
    await answer("w_1", false);
    db.update(srsCards).set({ archivedAt: 1 }).where(eq(srsCards.itemId, "w_1")).run();
    expect(repo.getMissedTodayIds()).toEqual([]);
  });
});

describe("recovered in a mistakes round", () => {
  test("a wrong answer and a good retry recover the word without touching the planning", async () => {
    await answer("w_1", false);
    await answer("w_1", false);
    await answer("w_1", true, { isRetry: true });
    const planned = readCard("w_1");
    repo.markRecovered("w_1");
    expect(repo.getMissedTodayIds()).toEqual([]);
    expect(readCard("w_1")).toEqual(planned);
  });

  test("a word missed again after its recovery counts again", async () => {
    await answer("w_1", false);
    repo.markRecovered("w_1");
    await answer("w_1", false);
    expect(repo.getMissedTodayIds()).toEqual(["w_1"]);
    repo.markRecovered("w_1");
    expect(repo.getMissedTodayIds()).toEqual([]);
  });

  test("a recovery at the very moment of the mistake does not count", async () => {
    await answer("w_1", false);
    const missedAt = readCard("w_1")!.lastReviewedAt!;
    repo.markRecovered("w_1", missedAt);
    expect(repo.getMissedTodayIds()).toEqual(["w_1"]);
    repo.markRecovered("w_1", missedAt + 1);
    expect(repo.getMissedTodayIds()).toEqual([]);
  });

  test("a finished lesson only accepts recoveries strictly after it", () => {
    repo.markRecovered("w_1", at(10, 9));
    repo.markRecovered("w_2", at(10, 10));
    repo.markRecovered("w_3", at(10, 10) + 1);
    expect(repo.filterUnrecovered(["w_1", "w_2", "w_3"], at(10, 10))).toEqual(["w_1", "w_2"]);
  });

  test("a round across midnight keeps both recoveries and drops older days", () => {
    repo.markRecovered("w_3", at(8, 12));
    repo.markRecovered("w_1", at(10, 23, 59));
    repo.markRecovered("w_2", at(11, 0, 1));
    expect(repo.filterUnrecovered(["w_1", "w_2"], at(10, 23, 58))).toEqual([]);
    expect(
      db
        .select()
        .from(appMeta)
        .all()
        .map((row) => row.value)
        .join()
    ).not.toContain("w_3");
  });

  test("an unreadable value counts as nothing recovered", async () => {
    await answer("w_1", false);
    db.insert(appMeta).values({ key: "missed_words_recovered", value: "{" }).run();
    expect(repo.getMissedTodayIds()).toEqual(["w_1"]);
  });

  test("resetting progress removes the recoveries", () => {
    repo.markRecovered("w_1", at(10, 13));
    new ProgressBackupRepository(db as never).resetAllUserProgress();
    expect(repo.filterUnrecovered(["w_1"], at(10, 12))).toEqual(["w_1"]);
  });
});
