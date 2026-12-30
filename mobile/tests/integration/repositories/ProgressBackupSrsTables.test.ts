import { eq } from "drizzle-orm";
import { ProgressBackupRepository } from "../../../src/core/db/repositories/ProgressBackupRepository";
import {
  inspectProgressBackup,
  PROGRESS_BACKUP_SCHEMA_VERSION,
  ProgressBackupPayload,
  serializeProgressBackup,
} from "../../../src/core/backup/progressBackupModel";
import {
  SrsAttemptType,
  sentencePractice,
  SkillPillar,
  srsCards,
  srsItemPillars,
  srsReviewLogs,
  words,
} from "../../../src/db/schema";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";

type TestDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];
type BackupCard = ProgressBackupPayload["srsCards"][number];

async function openRepo(): Promise<{ db: TestDb; repo: ProgressBackupRepository }> {
  const { db } = await createTestDrizzleDb();
  return { db, repo: new ProgressBackupRepository(db) };
}

function makeCard(overrides: Partial<BackupCard>): BackupCard {
  return {
    itemId: "w_1",
    itemType: "word",
    status: "review",
    easinessFactor: 2.5,
    stability: 4,
    difficulty: 5,
    intervalDays: 4,
    repetitions: 2,
    lapses: 0,
    correctStreak: 2,
    totalReviews: 2,
    totalCorrect: 2,
    avgResponseMs: 1000,
    lastReviewedAt: 100,
    nextReviewAt: 500,
    meaningQualified: 1,
    ...overrides,
  };
}

function makePayload(overrides: Partial<ProgressBackupPayload> = {}): ProgressBackupPayload {
  return {
    schemaVersion: PROGRESS_BACKUP_SCHEMA_VERSION,
    exportedAtMs: 1_700_000_000_000,
    srsCards: [],
    srsReviewLogs: [],
    dailyActivity: [],
    examResults: [],
    studyMilestones: [],
    speakingProgress: [],
    appMeta: [],
    ...overrides,
  };
}

function makeLog(
  skillPillar: SkillPillar,
  isCorrect: 0 | 1,
  reviewedAt: number,
  attemptType?: SrsAttemptType,
  itemId = "w_1"
) {
  return { itemId, skillPillar, rating: 3, isCorrect, responseTimeMs: 1, reviewedAt, attemptType };
}

/** Writes the snapshot to a file and reads it back, as a real backup does. */
function throughFile(payload: ProgressBackupPayload): ProgressBackupPayload {
  const inspection = inspectProgressBackup(serializeProgressBackup(payload));
  if (inspection.status !== "ok") throw new Error(inspection.status);
  expect(inspection.droppedRows).toBe(0);
  return inspection.payload;
}

const pillarsOf = (db: TestDb) =>
  db
    .select()
    .from(srsItemPillars)
    .all()
    .map((row) => row.skillPillar);

describe("backup of pillars and sentence practice", () => {
  test("an extra mistake never hides the scheduled mistake that cleared the pillars", async () => {
    const source = await openRepo();
    source.db.insert(srsCards).values(makeCard({})).run();
    source.db
      .insert(srsReviewLogs)
      .values([
        makeLog("listening", 1, 10, "scheduled"),
        makeLog("vocabulary", 0, 20, "scheduled"),
        makeLog("vocabulary", 0, 30, "extra_practice"),
        makeLog("vocabulary", 1, 40, "retry"),
      ])
      .run();
    const payload = throughFile(source.repo.exportProgressSnapshot(1_700_000_000_000));
    expect(payload.schemaVersion).toBe(1);
    expect(payload.srsReviewLogs).toHaveLength(3);

    const target = await openRepo();
    target.repo.restoreProgressSnapshot(payload, "import");
    expect(pillarsOf(target.db)).toEqual([]);
    expect(
      target.db
        .select()
        .from(srsReviewLogs)
        .all()
        .map((log) => [log.attemptType, log.itemType])
    ).toEqual([
      ["scheduled", "word"],
      ["scheduled", "word"],
      ["extra_practice", "word"],
    ]);
  });

  test("restoring replaces pillars with the ones the restored logs prove", async () => {
    const { db, repo } = await openRepo();
    db.insert(srsItemPillars)
      .values({ itemId: "w_1", skillPillar: "grammar_roots", passedAt: 1 })
      .run();
    repo.restoreProgressSnapshot(
      makePayload({
        srsCards: [makeCard({})],
        srsReviewLogs: [makeLog("vocabulary", 0, 5), makeLog("listening", 1, 10)],
      })
    );
    expect(pillarsOf(db)).toEqual(["listening"]);
  });

  test("sentence practice survives a round trip", async () => {
    const source = await openRepo();
    const rows = [
      { sentenceId: "s_1", correctStreak: 2, lapses: 1, lastPracticedAt: 70 },
      { sentenceId: "s_2", correctStreak: 0, lapses: 3, lastPracticedAt: null },
    ];
    source.db.insert(sentencePractice).values(rows).run();
    const target = await openRepo();
    target.repo.restoreProgressSnapshot(
      throughFile(source.repo.exportProgressSnapshot(1_700_000_000_000)),
      "import"
    );
    expect(target.db.select().from(sentencePractice).all()).toEqual(rows);
  });

  test("a file from an older app turns sentence cards into sentence practice", async () => {
    const { db, repo } = await openRepo();
    const legacy = makePayload({
      srsCards: [
        makeCard({ itemId: "s_1", itemType: "sentence", correctStreak: 2, lapses: 1 }),
        makeCard({ itemId: "w_1" }),
      ],
      srsReviewLogs: [makeLog("listening", 1, 100, undefined, "s_1")],
    });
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
    repo.restoreProgressSnapshot(throughFile(legacy), "import");

    expect(db.select().from(sentencePractice).all()).toEqual([
      { sentenceId: "s_1", correctStreak: 2, lapses: 1, lastPracticedAt: 100 },
    ]);
    expect(db.select().from(srsReviewLogs).all()[0]).toMatchObject({
      itemType: "sentence",
      attemptType: "contextual_practice",
    });
    expect(pillarsOf(db)).toEqual([]);
    const archived = (id: string) =>
      db.select().from(srsCards).where(eq(srsCards.itemId, id)).get()?.archivedAt;
    expect(archived("s_1")).toEqual(expect.any(Number));
    expect(archived("w_1")).toBeNull();
  });

  test("a duplicate sentence rolls an import back completely", async () => {
    const { db, repo } = await openRepo();
    const existing = { sentenceId: "s_old", correctStreak: 1, lapses: 0, lastPracticedAt: 5 };
    db.insert(sentencePractice).values(existing).run();
    const row = { sentenceId: "s_1", correctStreak: 1, lapses: 0, lastPracticedAt: 1 };
    expect(() =>
      repo.restoreProgressSnapshot(
        makePayload({ srsCards: [makeCard({})], sentencePractice: [row, row] }),
        "import"
      )
    ).toThrow("incomplete");
    expect(db.select().from(sentencePractice).all()).toEqual([existing]);
    expect(db.select().from(srsCards).all()).toEqual([]);
  });

  test("exported cards carry no registry column", async () => {
    const { db, repo } = await openRepo();
    db.insert(srsCards)
      .values({ ...makeCard({}), archivedAt: 9 })
      .run();
    expect(repo.exportProgressSnapshot(1).srsCards).toEqual([makeCard({})]);
  });

  test("a full reset empties pillars and sentence practice", async () => {
    const { db, repo } = await openRepo();
    db.insert(srsItemPillars)
      .values({ itemId: "w_1", skillPillar: "listening", passedAt: 1 })
      .run();
    db.insert(sentencePractice).values({ sentenceId: "s_1" }).run();
    repo.resetAllUserProgress();
    expect(db.select().from(srsItemPillars).all()).toEqual([]);
    expect(db.select().from(sentencePractice).all()).toEqual([]);
  });
});
