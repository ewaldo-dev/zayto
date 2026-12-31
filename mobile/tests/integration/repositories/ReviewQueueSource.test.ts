import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { reconcileRegistry } from "../../setup/srsFixtures";
import { AnalyticsRepository } from "../../../src/core/db/repositories/AnalyticsRepository";
import { LessonRepository } from "../../../src/core/db/repositories/LessonRepository";
import {
  alphabetLetters,
  lessons,
  srsCards,
  SrsCardRow,
  SrsItemType,
  words,
} from "../../../src/db/schema";
import { isStruggling } from "../../../src/engine/srsStruggle";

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

describe("due from the start of the local day", () => {
  const at = (day: number, hour: number, minute = 0) =>
    new Date(2026, 5, day, hour, minute).getTime();

  test("a word answered at 20:00 is due the whole next day, in every counter and queue", () => {
    db.insert(words).values(makeWord("w_evening")).run();
    insertLetter("letter_1", 1);
    const due = { lastReviewedAt: at(10, 20), nextReviewAt: at(11, 20) };
    db.insert(srsCards)
      .values([makeCard("w_evening", "word", due), makeCard("letter_1", "letter", due)])
      .run();

    const countsAt = (nowMs: number) => [
      repo.countDueWords(nowMs),
      repo.getVocabularyBreakdown(nowMs).dueNowCount,
      repo.getDueReviewQueue(10, nowMs).length,
      repo.getDueScriptReviewCount(nowMs),
      repo.getDueScriptReviewQueue(10, nowMs).length,
    ];
    expect(countsAt(at(10, 23, 59))).toEqual([0, 0, 0, 0, 0]);
    expect(countsAt(at(11, 0))).toEqual([1, 1, 1, 1, 1]);
    expect(countsAt(at(11, 19))).toEqual([1, 1, 1, 1, 1]);
  });
});

describe("cards for a mistakes round", () => {
  test("loads exactly the given words in order, also before they count as learned", () => {
    db.insert(words)
      .values(["w_1", "w_unlearned", "w_archived"].map((id) => makeWord(id)))
      .run();
    db.insert(srsCards)
      .values([
        makeCard("w_1"),
        makeCard("w_unlearned", "word", { repetitions: 0, meaningQualified: 0 }),
        makeCard("w_archived", "word", { archivedAt: NOW }),
      ])
      .run();
    const ids = ["w_unlearned", "w_archived", "w_without_card", "w_1"];
    expect(repo.getReviewCardsByIds(ids).map(({ word }) => word.id)).toEqual([
      "w_unlearned",
      "w_1",
    ]);
    expect(repo.getReviewCardsByIds([])).toEqual([]);
  });
});

describe("forgetting load of the next planned round", () => {
  const insertDue = (count: number, elapsedDays: number, stability: number) => {
    const ids = Array.from({ length: count }, (_, i) => `w_${i}`);
    db.insert(words)
      .values(ids.map((id) => makeWord(id)))
      .run();
    db.insert(srsCards)
      .values(
        ids.map((id) =>
          makeCard(id, "word", { stability, lastReviewedAt: NOW - elapsedDays * DAY_MS })
        )
      )
      .run();
  };

  test("a long backlog weighs no more than the cards of one round", () => {
    insertDue(60, 5, 5);
    insertLetter("letter_1", 1);
    db.insert(srsCards)
      .values(makeCard("letter_1", "letter", { lastReviewedAt: NOW - 5 * DAY_MS }))
      .run();
    // FSRS: the recall chance is 90% once the elapsed days equal the stability.
    expect(repo.getForgettingLoad(10, 2, NOW)).toBeCloseTo(1.1, 5);
  });

  test("weaker memories weigh more, and nothing planned weighs nothing", () => {
    insertDue(10, 400, 1);
    expect(repo.getForgettingLoad(10, 0, NOW)).toBeGreaterThan(5);
    expect(repo.getForgettingLoad(0, 0, NOW)).toBe(0);
  });
});

describe("practice rounds", () => {
  test("early practice takes the weakest words and leaves out words answered today", () => {
    jest.useFakeTimers({ now: NOW });
    try {
      db.insert(words)
        .values([makeWord("w_today", 1), makeWord("w_strong", 1), makeWord("w_weak", 3)])
        .run();
      db.insert(srsCards)
        .values([
          makeCard("w_today", "word", { lapses: 9, stability: 1, lastReviewedAt: NOW - 1000 }),
          makeCard("w_strong", "word", { lapses: 5, stability: 90 }),
          makeCard("w_weak", "word", { stability: 5 }),
        ])
        .run();
      const pick = (limit: number) =>
        repo.getLearnedPracticeQueue(limit).map((card) => card.word.id);
      expect(pick(2)).toEqual(["w_weak", "w_strong"]);
      expect(pick(10)).toEqual(["w_weak", "w_strong", "w_today"]);
    } finally {
      jest.useRealTimers();
    }
  });

  test("a word leaves the difficult words after three correct answers in a row", () => {
    const mistakes = { lapses: 1, totalReviews: 9, totalCorrect: 6 };
    db.insert(words)
      .values(["w_solved", "w_easier", "w_harder", "w_failed", "w_clean"].map((id) => makeWord(id)))
      .run();
    db.insert(srsCards)
      .values([
        makeCard("w_solved", "word", { ...mistakes, lapses: 8, correctStreak: 3 }),
        makeCard("w_easier", "word", { ...mistakes, correctStreak: 2, difficulty: 4 }),
        makeCard("w_harder", "word", {
          ...mistakes,
          correctStreak: 2,
          difficulty: 9,
          avgResponseMs: 1,
        }),
        makeCard("w_failed", "word", { ...mistakes, correctStreak: 0, difficulty: 1 }),
        makeCard("w_clean", "word", { correctStreak: 1, totalReviews: 1, totalCorrect: 1 }),
      ])
      .run();
    const expected = ["w_failed", "w_harder", "w_easier"];
    expect(repo.getStruggleWords(10).map((word) => word.id)).toEqual(expected);
    expect(repo.getStruggleReviewCards(10).map((card) => card.word.id)).toEqual(expected);
    expect(repo.countStruggleWords(10)).toBe(3);
  });

  test("same-day practice after a mistake does not take a word off the difficult words", () => {
    const crammed = { totalReviews: 9, totalCorrect: 8, correctStreak: 3 };
    db.insert(words)
      .values(["w_lapsed", "w_missed", "w_solved"].map((id) => makeWord(id)))
      .run();
    db.insert(srsCards)
      .values([
        makeCard("w_lapsed", "word", { ...crammed, lapses: 1, status: "learning" }),
        makeCard("w_missed", "word", { ...crammed, intervalDays: 1 }),
        makeCard("w_solved", "word", { ...crammed, lapses: 1 }),
      ])
      .run();
    const listed = repo.getStruggleWords(10).map((word) => word.id);
    expect(listed.sort()).toEqual(["w_lapsed", "w_missed"]);
    expect(repo.countStruggleWords(10)).toBe(2);
    const cards = db.select().from(srsCards).all();
    expect(
      cards
        .filter(isStruggling)
        .map((card) => card.itemId)
        .sort()
    ).toEqual(listed);
  });

  test("a character leaves the weak characters after three correct answers in a row", () => {
    const mistakes = { lapses: 1, totalReviews: 9, totalCorrect: 6 };
    ["l_solved", "l_easier", "l_harder", "l_failed", "l_clean"].forEach(insertLetter);
    db.insert(srsCards)
      .values([
        makeCard("l_solved", "letter", { ...mistakes, lapses: 8, correctStreak: 3 }),
        makeCard("l_easier", "letter", { ...mistakes, lapses: 5, correctStreak: 2, difficulty: 4 }),
        makeCard("l_harder", "letter", { ...mistakes, correctStreak: 2, difficulty: 9 }),
        makeCard("l_failed", "letter", { ...mistakes, correctStreak: 0, difficulty: 1 }),
        makeCard("l_clean", "letter", { correctStreak: 1, totalReviews: 1, totalCorrect: 1 }),
      ])
      .run();
    expect(repo.getScriptMasteryBreakdown(NOW).weakItems.map(({ id }) => id)).toEqual([
      "l_failed",
      "l_harder",
      "l_easier",
    ]);
  });

  test("lesson refreshers put words with an unsolved mistake first, whatever the speed", () => {
    const mistakes = { lapses: 1, totalReviews: 9, totalCorrect: 6 };
    db.insert(lessons)
      .values({
        id: "lesson_x",
        slug: "x",
        titleNl: "x",
        titleSuraytLat: "x",
        titleSuraytSerto: "x",
        locationTheme: "x",
        orderIndex: 1,
        descriptionNl: "x",
      })
      .run();
    const ids = ["w_solved", "w_slow", "w_easier", "w_harder", "w_failed"];
    db.insert(words)
      .values(ids.map((id) => ({ ...makeWord(id), lessonId: "lesson_x" })))
      .run();
    db.insert(srsCards)
      .values([
        makeCard("w_solved", "word", { ...mistakes, lapses: 8, correctStreak: 3, repetitions: 5 }),
        makeCard("w_slow", "word", { avgResponseMs: 60000, repetitions: 6 }),
        makeCard("w_easier", "word", { ...mistakes, lapses: 4, correctStreak: 2, difficulty: 4 }),
        makeCard("w_harder", "word", { ...mistakes, correctStreak: 2, difficulty: 9 }),
        makeCard("w_failed", "word", { ...mistakes, correctStreak: 0, difficulty: 1 }),
      ])
      .run();
    const lessonRepo = new LessonRepository(db as never);
    const expected = ["w_failed", "w_harder", "w_easier", "w_solved", "w_slow"];
    expect(lessonRepo.getRefreshWords("lesson_x").words.map(({ id }) => id)).toEqual(expected);
    expect(lessonRepo.getRoundData("lesson_x", 5)?.batchWords.map(({ id }) => id)).toEqual(
      expected
    );
  });
});
