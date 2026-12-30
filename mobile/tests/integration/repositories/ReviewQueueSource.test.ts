import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { reconcileRegistry } from "../../setup/srsFixtures";
import { AnalyticsRepository } from "../../../src/core/db/repositories/AnalyticsRepository";
import { alphabetLetters, srsCards, SrsCardRow, SrsItemType, words } from "../../../src/db/schema";

type TestDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];
type SqlDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["sqlDb"];
const DAY_MS = 86_400_000;
const NOW = new Date(2026, 5, 10, 12, 0).getTime();
let db: TestDb;
let sqlDb: SqlDb;
let repo: AnalyticsRepository;

beforeEach(async () => {
  ({ db, sqlDb } = await createTestDrizzleDb());
  repo = new AnalyticsRepository(db as never);
});

const makeWord = (id: string, priorityTier = 2) => ({
  id,
  suraytLat: id,
  suraytLatSearch: id,
  suraytSerto: "x",
  suraytSertoUnvocalized: "x",
  partOfSpeech: "noun",
  translationNl: "x",
  translationEn: "x",
  translationDe: "x",
  priorityTier,
});

const makeCard = (
  itemId: string,
  itemType: SrsItemType = "word",
  overrides: Partial<SrsCardRow> = {}
) => ({
  itemId,
  itemType,
  status: "review" as const,
  stability: 5,
  difficulty: 5,
  intervalDays: 5,
  repetitions: 3,
  correctStreak: 3,
  totalReviews: 3,
  totalCorrect: 3,
  meaningQualified: 1,
  lastReviewedAt: NOW - 6 * DAY_MS,
  nextReviewAt: NOW - DAY_MS,
  ...overrides,
});

function insertLetter(id: string, orderSyriac: number): void {
  db.insert(alphabetLetters)
    .values({
      id,
      orderSyriac,
      orderLatin: orderSyriac,
      nameLat: id,
      latinChar: "x",
      latinUpper: "X",
      phoneticValue: "x",
      sertoIsolated: "x",
    })
    .run();
}

describe("counters and review queues share one source", () => {
  test("archived word cards are in no count and in no queue", () => {
    db.insert(words)
      .values(["w_due", "w_lapsed", "w_archived"].map((id) => makeWord(id)))
      .run();
    db.insert(srsCards)
      .values([
        makeCard("w_due"),
        makeCard("w_lapsed", "word", { status: "learning", lapses: 1, correctStreak: 0 }),
        makeCard("w_archived", "word", { lapses: 2, archivedAt: NOW - DAY_MS }),
        makeCard("w_orphan"),
      ])
      .run();
    db.run("UPDATE srs_cards SET archived_at = 1 WHERE item_id = 'w_orphan'");

    const queue = repo.getDueReviewQueue(10_000, NOW);
    expect(queue.map((card) => card.word.id).sort()).toEqual(["w_due", "w_lapsed"]);
    expect(repo.countDueWords(NOW)).toBe(2);
    const breakdown = repo.getVocabularyBreakdown(NOW);
    expect(breakdown).toMatchObject({ total: 2, dueNowCount: 2 });
    expect(repo.getLearnedPracticeQueue(10)).toHaveLength(2);
    expect(repo.getStruggleWords(10).map((word) => word.id)).toEqual(["w_lapsed"]);
    expect(repo.getStruggleReviewCards(10).map((card) => card.word.id)).toEqual(["w_lapsed"]);
    expect(repo.countStruggleWords(10)).toBe(1);
  });

  test("only archived words leave nothing learned", () => {
    db.insert(srsCards)
      .values(makeCard("w_gone", "word", { archivedAt: NOW }))
      .run();
    expect(repo.hasLearnedWord()).toBe(false);
  });

  test("script counts match the script queue and progress after the registry ran", () => {
    insertLetter("letter_1", 1);
    insertLetter("letter_2", 2);
    db.insert(srsCards)
      .values([
        makeCard("letter_1", "letter"),
        makeCard("letter_2", "letter", { status: "learning", lapses: 1, correctStreak: 0 }),
        makeCard("letter_gone", "letter"),
      ])
      .run();
    reconcileRegistry(db);

    expect(repo.getDueScriptReviewQueue(10_000, NOW)).toHaveLength(2);
    expect(repo.getDueScriptReviewCount(NOW)).toBe(2);
    expect(repo.getScriptLearnedCount()).toBe(2);
    expect(repo.getScriptMasteryBreakdown(NOW).learnedTotal).toBe(2);
  });
});

describe("due queue order", () => {
  test("words: tier first, then the fastest forgetting rate", () => {
    db.insert(words)
      .values([makeWord("w_core_old", 1), makeWord("w_core_new", 1), makeWord("w_standard", 2)])
      .run();
    db.insert(srsCards)
      .values([
        makeCard("w_core_old", "word", { stability: 15, lastReviewedAt: NOW - 90 * DAY_MS }),
        makeCard("w_core_new", "word", { stability: 1, lastReviewedAt: NOW - DAY_MS }),
        makeCard("w_standard", "word", { stability: 1, lastReviewedAt: NOW - DAY_MS }),
      ])
      .run();
    const queue = repo.getDueReviewQueue(10, NOW).map((card) => card.word.id);
    expect(queue).toEqual(["w_core_new", "w_core_old", "w_standard"]);
  });

  test("words: a long forgotten word gets a reserved place", () => {
    const core = Array.from({ length: 12 }, (_, i) => `w_core_${i}`);
    db.insert(words)
      .values([...core.map((id) => makeWord(id, 1)), makeWord("w_forgotten", 3)])
      .run();
    db.insert(srsCards)
      .values([
        ...core.map((id) => makeCard(id)),
        makeCard("w_forgotten", "word", { lastReviewedAt: NOW - 400 * DAY_MS }),
      ])
      .run();
    const queue = repo.getDueReviewQueue(10, NOW).map((card) => card.word.id);
    expect(queue).toHaveLength(10);
    expect(queue).toContain("w_forgotten");
  });

  test("the queues never read the growing review log", () => {
    const wordIds = Array.from({ length: 1833 }, (_, i) => `w_${i}`);
    insertLetter("letter_1", 1);
    db.transaction((tx) => {
      for (const id of wordIds) {
        tx.insert(words).values(makeWord(id)).run();
        tx.insert(srsCards).values(makeCard(id)).run();
      }
      tx.insert(srsCards).values(makeCard("letter_1", "letter")).run();
    });
    const statements: string[] = [];
    const prepare = sqlDb.prepare.bind(sqlDb);
    const spy = jest.spyOn(sqlDb, "prepare").mockImplementation((source, params) => {
      statements.push(source);
      return prepare(source, params);
    });
    expect(repo.getDueReviewQueue(10, NOW)).toHaveLength(10);
    expect(repo.getDueScriptReviewQueue(2, NOW)).toHaveLength(1);
    spy.mockRestore();
    expect(statements.length).toBeGreaterThan(0);
    expect(statements.filter((source) => source.includes("srs_review_logs"))).toEqual([]);
  });
});
