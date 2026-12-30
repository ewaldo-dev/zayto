import initSqlJs, { Database as SqlJsDatabase } from "sql.js";
import { RawSqliteDb } from "../../../src/db/clientSchemaBootstrap";
import { prepareSrsStorage } from "../../../src/db/srsSchemaBootstrap";
import { getLocalMidnight } from "../../../src/core/utils/localDate";
import { TEST_SCHEMA_SQL } from "../../setup/createTestDrizzleDb";
import { createRawSqliteAdapter } from "../../setup/rawSqliteAdapter";

const NOW = new Date(2027, 2, 10, 12).getTime();
const DAY_MS = 86_400_000;
let SQL: Awaited<ReturnType<typeof initSqlJs>>;
let sqlDb: SqlJsDatabase;
let db: RawSqliteDb;

beforeAll(async () => {
  SQL = await initSqlJs({ locateFile: (file) => require.resolve(`sql.js/dist/${file}`) });
});

beforeEach(() => {
  sqlDb = new SQL.Database();
  sqlDb.exec(TEST_SCHEMA_SQL);
  db = createRawSqliteAdapter(sqlDb);
});

afterEach(() => {
  jest.restoreAllMocks();
  sqlDb.close();
});

/** A card the old model hid: lapsed, so `repetitions` is 0 although it was answered correctly. */
function insertCard(id: string, nextReviewAt: number, tier = 1, repetitions = 0): void {
  sqlDb.run(
    `INSERT INTO words (id, surayt_lat, surayt_lat_search, surayt_serto, surayt_serto_unvocalized,
       part_of_speech, translation_nl, translation_en, translation_de, priority_tier)
     VALUES (?, 'x', 'x', 'x', 'x', 'noun', 'x', 'x', 'x', ?)`,
    [id, tier]
  );
  sqlDb.run(
    `INSERT INTO srs_cards (item_id, item_type, status, stability, difficulty, interval_days,
       repetitions, lapses, correct_streak, total_reviews, total_correct, last_reviewed_at,
       next_review_at, meaning_qualified)
     VALUES (?, 'word', 'learning', 1, 5, 0, ?, 1, 0, 4, 3, ?, ?, 1)`,
    [id, repetitions, nextReviewAt - DAY_MS, nextReviewAt]
  );
}

const cards = () =>
  db.getAllSync<{ item_id: string; repetitions: number; next_review_at: number }>(
    "SELECT item_id, repetitions, next_review_at FROM srs_cards ORDER BY item_id"
  );

const dueDay = (at: number) =>
  Math.max(0, Math.round((getLocalMidnight(at) - getLocalMidnight(NOW)) / DAY_MS));

const id = (i: number) => `w_${String(i).padStart(2, "0")}`;

describe("bringing hidden cards back", () => {
  test("spreads 45 overdue cards over days, ten at a time, core words and oldest first", () => {
    for (let i = 0; i < 45; i += 1) insertCard(id(i), NOW - (60 - i) * DAY_MS, i < 5 ? 2 : 1);

    prepareSrsStorage(db, NOW);

    const byId = new Map(cards().map((card) => [card.item_id, card]));
    expect(cards().every((card) => card.repetitions === 1)).toBe(true);
    const perDay = new Map<number, number>();
    for (const card of cards()) {
      const day = dueDay(card.next_review_at);
      perDay.set(day, (perDay.get(day) ?? 0) + 1);
    }
    expect([...perDay.entries()].sort((a, b) => a[0] - b[0])).toEqual([
      [0, 10],
      [1, 10],
      [2, 10],
      [3, 10],
      [4, 5],
    ]);
    // Tier 1 comes first, so the five older tier 2 words close the line.
    expect(byId.get(id(5))!.next_review_at).toBe(NOW - 55 * DAY_MS);
    expect(dueDay(byId.get(id(0))!.next_review_at)).toBe(4);
  });

  test("leaves cards that are not due, and cards that were never hidden", () => {
    insertCard("future", NOW + 9 * DAY_MS);
    insertCard("visible", NOW - 30 * DAY_MS, 1, 2);

    prepareSrsStorage(db, NOW);

    expect(cards()).toEqual([
      { item_id: "future", repetitions: 1, next_review_at: NOW + 9 * DAY_MS },
      { item_id: "visible", repetitions: 2, next_review_at: NOW - 30 * DAY_MS },
    ]);
  });

  test("runs on every start, so a lapse in an older app version cannot hide a word", () => {
    prepareSrsStorage(db, NOW);
    insertCard("downgraded", NOW - DAY_MS);

    prepareSrsStorage(db, NOW);
    const first = cards();
    prepareSrsStorage(db, NOW + 3 * DAY_MS);

    expect(first).toEqual([
      { item_id: "downgraded", repetitions: 1, next_review_at: NOW - DAY_MS },
    ]);
    expect(cards()).toEqual(first);
  });

  test("an interrupted run changes nothing and the next one finishes", () => {
    for (let i = 0; i < 15; i += 1) insertCard(id(i), NOW - (20 - i) * DAY_MS);
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const run = db.runSync;
    let revivals = 0;
    const failing: RawSqliteDb = {
      ...db,
      runSync: (source, params) => {
        if (source.startsWith("UPDATE srs_cards SET repetitions") && (revivals += 1) > 7) {
          throw new Error("killed");
        }
        return run(source, params);
      },
    };

    prepareSrsStorage(failing, NOW);
    expect(cards().every((card) => card.repetitions === 0)).toBe(true);

    prepareSrsStorage(db, NOW);
    expect(cards().filter((card) => dueDay(card.next_review_at) === 1)).toHaveLength(5);
  });

  const card = (itemId: string) =>
    db.getAllSync<{ repetitions: number; next_review_at: number; meaning_qualified: number }>(
      "SELECT repetitions, next_review_at, meaning_qualified FROM srs_cards WHERE item_id = ?",
      [itemId]
    )[0];

  const logAnswer = (itemId: string, pillar: string) =>
    sqlDb.run(
      `INSERT INTO srs_review_logs (item_id, skill_pillar, rating, is_correct, response_time_ms,
         reviewed_at) VALUES (?, ?, 3, 1, 1000, ?)`,
      [itemId, pillar, NOW - 20 * DAY_MS]
    );

  test("letters and vowels were never hidden, so they keep their date and take no slot", () => {
    for (let i = 0; i < 22; i += 1) {
      sqlDb.run(
        `INSERT INTO alphabet_letters (id, order_syriac, order_latin, name_lat, latin_char,
           latin_upper, phonetic_value, serto_isolated) VALUES (?, ?, ?, 'x', 'x', 'X', 'x', 'x')`,
        [`letter_${i}`, i, i]
      );
      sqlDb.run(
        `INSERT INTO srs_cards (item_id, item_type, status, repetitions, total_reviews,
           total_correct, next_review_at) VALUES (?, 'letter', 'learning', 0, 2, 1, ?)`,
        [`letter_${i}`, NOW - DAY_MS]
      );
    }
    for (let i = 0; i < 10; i += 1) insertCard(id(i), NOW - DAY_MS);

    prepareSrsStorage(db, NOW);

    expect(cards().every((row) => row.repetitions === 1)).toBe(true);
    expect(cards().every((row) => row.next_review_at === NOW - DAY_MS)).toBe(true);
  });

  test.each([0, 1])(
    "a word whose meaning was proven before the lapse returns (repetitions %i)",
    (repetitions) => {
      insertCard("proven", NOW - DAY_MS, 1, repetitions);
      sqlDb.run("UPDATE srs_cards SET meaning_qualified = 0");
      logAnswer("proven", "vocabulary");

      prepareSrsStorage(db, NOW);

      expect(card("proven")).toMatchObject({ repetitions: 1, meaning_qualified: 1 });
    }
  );

  test("a word that was only written stays unlearned and takes no slot", () => {
    insertCard("written", NOW - 60 * DAY_MS);
    sqlDb.run("UPDATE srs_cards SET meaning_qualified = 0 WHERE item_id = 'written'");
    logAnswer("written", "grammar_roots");
    for (let i = 0; i < 10; i += 1) insertCard(id(i), NOW - DAY_MS);

    prepareSrsStorage(db, NOW);

    expect(card("written")).toMatchObject({ repetitions: 1, meaning_qualified: 0 });
    expect(cards().every((row) => dueDay(row.next_review_at) === 0)).toBe(true);
  });
});
