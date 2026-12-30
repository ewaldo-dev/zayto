import initSqlJs, { Database as SqlJsDatabase } from "sql.js";
import { drizzle } from "drizzle-orm/sql-js";
import { AnalyticsRepository } from "../../../src/core/db/repositories/AnalyticsRepository";
import { TrackerRepository } from "../../../src/core/db/repositories/TrackerRepository";
import { RawSqliteDb } from "../../../src/db/clientSchemaBootstrap";
import * as schema from "../../../src/db/schema";
import { prepareSrsStorage } from "../../../src/db/srsSchemaBootstrap";
import { calculateNextSrsState } from "../../../src/engine/srs";
import { getSrsItemPolicy } from "../../../src/engine/srsItemPolicy";
import { TEST_SCHEMA_SQL } from "../../setup/createTestDrizzleDb";
import { createRawSqliteAdapter } from "../../setup/rawSqliteAdapter";

const FLAG = "srs_fsrs5_migrated";
const DAY_MS = 86_400_000;
const NOW = 1_800_000_000_000;
const LAST = NOW - 5 * DAY_MS;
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

interface LegacyCard {
  type: string;
  status: string;
  interval: number;
  reps: number;
  correct: number;
  streak: number;
  lapses: number;
  last: number | null;
  next: number;
}

function insertCard(id: string, overrides: Partial<LegacyCard> = {}): void {
  const card: LegacyCard = {
    type: "word",
    status: "review",
    interval: 10,
    reps: 3,
    correct: 3,
    streak: 3,
    lapses: 0,
    last: LAST,
    next: LAST + 10 * DAY_MS,
    ...overrides,
  };
  if (card.type === "word") {
    sqlDb.run(
      `INSERT INTO words (id, surayt_lat, surayt_lat_search, surayt_serto, surayt_serto_unvocalized, part_of_speech, translation_nl, translation_en, translation_de)
       VALUES (?, 'x', 'x', 'x', 'x', 'noun', 'x', 'x', 'x')`,
      [id]
    );
  }
  sqlDb.run(
    `INSERT INTO srs_cards (item_id, item_type, status, stability, difficulty, interval_days, repetitions, lapses, correct_streak, total_reviews, total_correct, last_reviewed_at, next_review_at, meaning_qualified)
     VALUES (?, ?, ?, 77, 2, ?, ?, ?, ?, 4, ?, ?, ?, 1)`,
    [
      id,
      card.type,
      card.status,
      card.interval,
      card.reps,
      card.lapses,
      card.streak,
      card.correct,
      card.last,
      card.next,
    ]
  );
}

const readCard = (id: string) =>
  db.getFirstSync<Record<string, number | string | null>>(
    "SELECT * FROM srs_cards WHERE item_id = ?",
    [id]
  )!;
const readFlag = () =>
  db.getFirstSync<{ value: string }>("SELECT value FROM app_meta WHERE key = ?", [FLAG])?.value;

/** Fails while the cards are being converted. */
function failing(): RawSqliteDb {
  return {
    ...db,
    runSync(source, params) {
      if (source.includes(FLAG) || params?.includes(FLAG)) throw new Error("killed");
      return db.runSync(source, params);
    },
  };
}

describe("migrateSrsToFsrs5", () => {
  test("keeps the rhythm of words and letters without moving a due date", () => {
    insertCard("w_mastered", { status: "mastered", interval: 21, next: 123 });
    insertCard("l_10", { type: "letter", interval: 10 });
    insertCard("v_1", { type: "vowel", interval: 1 });
    prepareSrsStorage(db);

    const word = readCard("w_mastered");
    expect(word).toMatchObject({ status: "review", interval_days: 21, next_review_at: 123 });
    expect(word.stability).toBeCloseTo(21, 6);
    expect(word.difficulty).toBeCloseTo(5.28243442, 6);
    expect(readCard("l_10").stability).toBeCloseTo(21.7126, 4);
    expect(readCard("l_10").next_review_at).toBe(LAST + 10 * DAY_MS);
    expect(readCard("v_1").stability).toBeCloseTo(2.1713, 4);
    expect(readFlag()).toBe("1");
  });

  test("brings back lapsed words that had vanished from the review queue", () => {
    insertCard("w_lost", {
      status: "learning",
      interval: 0,
      reps: 0,
      streak: 0,
      lapses: 1,
      next: LAST,
    });
    insertCard("w_never", { status: "learning", interval: 0, reps: 0, correct: 0, next: LAST });
    prepareSrsStorage(db);
    const analytics = new AnalyticsRepository(drizzle(sqlDb, { schema }) as never);
    expect(analytics.getDueReviewQueue(10, NOW).map((card) => card.word.id)).toEqual(["w_lost"]);
    expect(readCard("w_lost").stability).toBeCloseTo(0.40255, 6);
  });

  test("leaves new cards, sentence cards and logs alone", () => {
    insertCard("s_1", { type: "sentence", streak: 2, lapses: 1 });
    insertCard("w_new", { status: "new", reps: 0, correct: 0, last: null, next: 0 });
    sqlDb.run(
      `INSERT INTO srs_review_logs (item_id, skill_pillar, rating, is_correct, response_time_ms, reviewed_at)
       VALUES ('s_1', 'listening', 3, 1, 900, 5)`
    );
    prepareSrsStorage(db);
    expect(readCard("s_1")).toMatchObject({ stability: 77, archived_at: expect.any(Number) });
    expect(readCard("w_new")).toMatchObject({ status: "new", stability: 77 });
    expect(db.getAllSync("SELECT * FROM sentence_practice")).toHaveLength(1);
    expect(db.getAllSync("SELECT * FROM srs_review_logs")).toHaveLength(1);
  });

  test("runs once", () => {
    insertCard("w_1");
    prepareSrsStorage(db);
    const converted = readCard("w_1");
    sqlDb.run("UPDATE srs_cards SET stability = 55 WHERE item_id = 'w_1'");
    prepareSrsStorage(db);
    expect(readCard("w_1")).toEqual({ ...converted, stability: 55 });
  });

  test("a failed run changes nothing, and the next start spares cards reviewed meanwhile", () => {
    insertCard("w_reviewed", { interval: 4 });
    insertCard("w_retried", { interval: 4 });
    insertCard("w_other", { interval: 4 });
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    prepareSrsStorage(failing());
    expect(warn).toHaveBeenCalledTimes(1);
    expect(readCard("w_other").stability).toBe(77);
    expect(readFlag()).toBeUndefined();

    const tracker = new TrackerRepository(drizzle(sqlDb, { schema }) as never);
    for (const itemId of ["w_reviewed", "w_retried"]) {
      tracker.applyExerciseAttempt(
        {
          itemId,
          skillPillar: "vocabulary",
          rating: 3,
          isCorrect: true,
          isRetry: itemId === "w_retried",
          responseTimeMs: 900,
          nowMs: NOW,
          todayIso: "2027-01-15",
          xpEarned: 5,
          studySeconds: 2,
        },
        ({ card, itemType, attemptType, allowSameDayUpdate }) => ({
          nextState: calculateNextSrsState({
            card,
            policy: getSrsItemPolicy(itemType),
            rating: 3,
            attemptType,
            allowSameDayUpdate,
            responseTimeMs: 900,
            nowMs: NOW,
          }),
          meaningQualified: 1,
        })
      );
    }
    const reviewed = readCard("w_reviewed");
    expect(reviewed.stability).toBeGreaterThan(77);

    prepareSrsStorage(db);
    expect(readCard("w_reviewed")).toEqual(reviewed);
    expect(readCard("w_retried").stability).toBeCloseTo(4, 6);
    expect(readCard("w_other").stability).toBeCloseTo(4, 6);
    expect(readFlag()).toBe("1");
  });
});
