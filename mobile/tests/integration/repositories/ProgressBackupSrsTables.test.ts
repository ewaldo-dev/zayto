import { eq } from "drizzle-orm";
import { ProgressBackupRepository } from "../../../src/core/db/repositories/ProgressBackupRepository";
import {
  inspectProgressBackup,
  PROGRESS_BACKUP_SCHEMA_VERSION,
  ProgressBackupPayload,
  serializeProgressBackup,
} from "../../../src/core/backup/progressBackupModel";
import {
  appMeta,
  SrsAttemptType,
  SrsStatus,
  sentencePractice,
  SkillPillar,
  srsCards,
  srsItemPillars,
  srsReviewLogs,
  words,
} from "../../../src/db/schema";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";

type TestDb = Awaited<ReturnType<typeof createTestDrizzleDb>>["db"];
type BackupCard = ProgressBackupPayload["srsCards"][number] & { status: SrsStatus };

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

function insertWords(db: TestDb, firstNumber: number, count: number): void {
  db.insert(words)
    .values(
      Array.from({ length: count }, (_, i) => ({
        id: `w_${firstNumber + i}`,
        suraytLat: "x",
        suraytLatSearch: "x",
        suraytSerto: "x",
        suraytSertoUnvocalized: "x",
        partOfSpeech: "noun",
        translationNl: "x",
        translationEn: "x",
        translationDe: "x",
      }))
    )
    .run();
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
    source.db.insert(appMeta).values({ key: "srs_progress_tables_migrated", value: "1" }).run();
    const target = await openRepo();
    target.repo.restoreProgressSnapshot(
      throughFile(source.repo.exportProgressSnapshot(1_700_000_000_000)),
      "import"
    );
    expect(target.db.select().from(sentencePractice).all()).toEqual(rows);
  });

  test("a backup made after a failed table migration keeps the sentence progress", async () => {
    const source = await openRepo();
    source.db
      .insert(srsCards)
      .values(makeCard({ itemId: "s_1", itemType: "sentence", correctStreak: 2, lapses: 1 }))
      .run();
    const payload = throughFile(source.repo.exportProgressSnapshot(1_700_000_000_000));
    expect(payload).not.toHaveProperty("sentencePractice");

    const target = await openRepo();
    target.repo.restoreProgressSnapshot(payload, "import");
    expect(target.repo.exportProgressSnapshot(1).sentencePractice).toEqual([
      { sentenceId: "s_1", correctStreak: 2, lapses: 1, lastPracticedAt: 100 },
    ]);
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

  test("a full FSRS file keeps every memory value", async () => {
    const source = await openRepo();
    const card = makeCard({ stability: 12.3456, difficulty: 6.789, intervalDays: 1 });
    source.db.insert(srsCards).values(card).run();
    source.db.insert(appMeta).values({ key: "srs_fsrs5_migrated", value: "1" }).run();
    const payload = throughFile(source.repo.exportProgressSnapshot(1_700_000_000_000));
    expect(payload.srsModel).toBe("fsrs5");

    const target = await openRepo();
    target.repo.restoreProgressSnapshot(payload, "import");
    expect(target.repo.exportProgressSnapshot(1)).toMatchObject({
      srsModel: "fsrs5",
      srsCards: [card],
    });
  });

  test.each(["import", "startup"] as const)(
    "a file from the old model is converted once in %s mode",
    async (mode) => {
      const source = await openRepo();
      source.db
        .insert(srsCards)
        .values([
          makeCard({ itemId: "l_1", itemType: "letter", intervalDays: 10, stability: 99 }),
          makeCard({ itemId: "w_1", status: "mastered" as never, intervalDays: 30, stability: 99 }),
          makeCard({ itemId: "w_2", intervalDays: 0, repetitions: 0, totalCorrect: 1 }),
        ])
        .run();
      // Without the migration flag the cards still hold values of the old model.
      const payload = throughFile(source.repo.exportProgressSnapshot(1_700_000_000_000));
      expect(payload).not.toHaveProperty("srsModel");

      const target = await openRepo();
      target.repo.restoreProgressSnapshot(payload, mode);
      const restored = target.repo.exportProgressSnapshot(1);
      expect(restored.srsModel).toBe("fsrs5");
      const byId = new Map(restored.srsCards.map((card) => [card.itemId, card]));
      expect(byId.get("l_1")?.stability).toBeCloseTo(21.7126, 4);
      expect(byId.get("w_1")).toMatchObject({ status: "review", intervalDays: 30 });
      expect(byId.get("w_1")?.stability).toBeCloseTo(30, 6);
      expect(byId.get("w_2")).toMatchObject({ stability: 0.40255, repetitions: 1 });
    }
  );

  test("an old file spreads its hidden words over days", async () => {
    const source = await openRepo();
    const hidden = Array.from({ length: 15 }, (_, i) =>
      makeCard({ itemId: `w_${10 + i}`, repetitions: 0, totalCorrect: 1, nextReviewAt: 500 + i })
    );
    source.db.insert(srsCards).values(hidden).run();
    const target = await openRepo();
    insertWords(target.db, 10, 15);
    target.repo.restoreProgressSnapshot(
      throughFile(source.repo.exportProgressSnapshot(1)),
      "import"
    );
    const due = target.db.select().from(srsCards).all();
    expect(due.every((card) => card.repetitions === 1)).toBe(true);
    expect(due.filter((card) => card.nextReviewAt <= Date.now())).toHaveLength(10);
    expect(due.filter((card) => card.nextReviewAt > Date.now())).toHaveLength(5);
  });

  test("an old file gives no day slot to removed words or script items", async () => {
    const source = await openRepo();
    const hidden = (itemId: string, at: number, itemType: "word" | "letter" = "word") =>
      makeCard({ itemId, itemType, repetitions: 0, totalCorrect: 1, nextReviewAt: at });
    source.db
      .insert(srsCards)
      .values([
        ...Array.from({ length: 5 }, (_, i) => hidden(`gone_${i}`, 100 + i)),
        ...Array.from({ length: 5 }, (_, i) => hidden(`letter_${i}`, 200 + i, "letter")),
        ...Array.from({ length: 10 }, (_, i) => hidden(`w_${10 + i}`, 500 + i)),
      ])
      .run();
    const target = await openRepo();
    insertWords(target.db, 10, 10);

    target.repo.restoreProgressSnapshot(
      throughFile(source.repo.exportProgressSnapshot(1)),
      "import"
    );

    const restored = target.db.select().from(srsCards).all();
    expect(restored).toHaveLength(20);
    expect(restored.every((card) => card.nextReviewAt <= Date.now())).toBe(true);
  });

  test("an old file brings back a word whose meaning was proven before the lapse", async () => {
    const source = await openRepo();
    source.db
      .insert(srsCards)
      .values(makeCard({ repetitions: 0, meaningQualified: 0, totalCorrect: 1 }))
      .run();
    source.db
      .insert(srsReviewLogs)
      .values(makeLog("vocabulary", 1, 50))
      .run();
    const target = await openRepo();

    target.repo.restoreProgressSnapshot(
      throughFile(source.repo.exportProgressSnapshot(1)),
      "import"
    );

    expect(target.db.select().from(srsCards).all()).toEqual([
      expect.objectContaining({ repetitions: 1, meaningQualified: 1 }),
    ]);
  });

  test("a changed stability changes the signature, so the stored copy is rewritten", async () => {
    const { db, repo } = await openRepo();
    db.insert(srsCards).values(makeCard({})).run();
    const before = repo.getProgressStateSignature();
    db.update(srsCards).set({ stability: 4.5 }).run();
    expect(repo.getProgressStateSignature()).not.toBe(before);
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
