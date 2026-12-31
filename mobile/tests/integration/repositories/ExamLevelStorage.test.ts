import { eq } from "drizzle-orm";
import initSqlJs from "sql.js";
import type { ExamLevel } from "../../../src/core/config/examLevelOptions";
import {
  inspectProgressBackup,
  ProgressBackupPayload,
  serializeProgressBackup,
} from "../../../src/core/backup/progressBackupModel";
import { ExamRepository } from "../../../src/core/db/repositories/ExamRepository";
import { ProgressBackupRepository } from "../../../src/core/db/repositories/ProgressBackupRepository";
import { UserPreferencesRepository } from "../../../src/core/db/repositories/UserPreferencesRepository";
import { DEFAULT_USER_PREFERENCES } from "../../../src/core/preferences/userPreferencesModel";
import { ensureExamLevelColumns } from "../../../src/db/clientSchemaBootstrap";
import { examResults, examSessions } from "../../../src/db/schema";
import { createTestDrizzleDb } from "../../setup/createTestDrizzleDb";
import { createRawSqliteAdapter } from "../../setup/rawSqliteAdapter";

const EXAM_KEY = "chapter_lesson_01";

async function setUp() {
  const { db } = await createTestDrizzleDb();
  const exams = new ExamRepository(db as any);
  const record = (passed: boolean, level: ExamLevel) =>
    exams.recordOutcome({
      examKey: EXAM_KEY,
      examType: "chapter",
      passed,
      level,
      scorePct: passed ? 92 : 50,
      missedWordIds: [],
    });
  /** A result from before levels existed: passed at 80%, without a level. */
  const seedOldPass = () =>
    db
      .insert(examResults)
      .values({ examKey: EXAM_KEY, examType: "chapter", passed: 1, bestScore: 85, attempts: 1 })
      .run();
  return { db, exams, record, seedOldPass };
}

describe("passed level of an exam result", () => {
  test.each(["lenient", "normal", "strict"] as const)("a first pass stores %s", async (level) => {
    const { exams, record } = await setUp();
    expect(record(false, level).passedLevel).toBeNull();
    expect(record(true, level).passedLevel).toBe(level);
    expect(exams.getResult(EXAM_KEY)?.passedLevel).toBe(level);
  });

  test.each([
    ["lenient", null],
    ["normal", null],
    ["strict", "strict"],
  ] as const)("an old pass at 80%% passed again on %s becomes %s", async (level, expected) => {
    const { exams, record, seedOldPass } = await setUp();
    seedOldPass();
    expect(exams.getResult(EXAM_KEY)?.passedLevel).toBeNull();
    expect(record(true, level).passedLevel).toBe(expected);
    expect(exams.getResult(EXAM_KEY)?.passedLevel).toBe(expected);
  });

  test.each([
    ["lenient", "normal", true, "normal"],
    ["normal", "strict", true, "strict"],
    ["normal", "normal", true, "normal"],
    ["strict", "lenient", true, "strict"],
    ["normal", "strict", false, "normal"],
  ] as const)("passed on %s, then %s with passed=%s: %s", async (first, next, passed, expected) => {
    const { exams, record } = await setUp();
    record(true, first);
    record(passed, next);
    expect(exams.getResult(EXAM_KEY)).toMatchObject({ passed: true, passedLevel: expected });
  });
});

describe("exam level of an open session", () => {
  test("a session from before the update resumes on normal", async () => {
    const { db, exams } = await setUp();
    db.insert(examSessions)
      .values({
        examKey: EXAM_KEY,
        examType: "chapter",
        questionsJson: "[]",
        startedAt: 1,
        timeLimitSec: 240,
      })
      .run();
    expect(exams.getActiveSession(EXAM_KEY)?.examLevel).toBe("normal");
  });
});

describe("upgrade of an older database", () => {
  test("adds both columns once and keeps the rows", async () => {
    const SQL = await initSqlJs({ locateFile: (file) => require.resolve(`sql.js/dist/${file}`) });
    const sqlDb = new SQL.Database();
    sqlDb.run("CREATE TABLE exam_results (exam_key TEXT PRIMARY KEY NOT NULL, passed INTEGER)");
    sqlDb.run("CREATE TABLE exam_sessions (exam_key TEXT PRIMARY KEY NOT NULL)");
    sqlDb.run("INSERT INTO exam_results VALUES ('phase_1', 1)");
    const raw = createRawSqliteAdapter(sqlDb);

    ensureExamLevelColumns(raw);
    ensureExamLevelColumns(raw);

    expect(raw.getAllSync("SELECT * FROM exam_results")).toEqual([
      { exam_key: "phase_1", passed: 1, passed_level: null },
    ]);
    expect(raw.getAllSync("SELECT exam_level FROM exam_sessions")).toEqual([]);
    sqlDb.close();
  });
});

describe("backup round trip", () => {
  async function restoreElsewhere(json: string, localLevel: ExamLevel) {
    const inspection = inspectProgressBackup(json);
    if (inspection.status !== "ok") throw new Error(inspection.status);
    const { db, exams } = await setUp();
    const preferences = new UserPreferencesRepository(db as any);
    preferences.saveUserPreferences({ ...DEFAULT_USER_PREFERENCES, examLevel: localLevel });
    new ProgressBackupRepository(db).restoreProgressSnapshot(inspection.payload, "import");
    return {
      passedLevel: exams.getResult(EXAM_KEY)?.passedLevel,
      examLevel: preferences.resolveInitialUserPreferences().preferences.examLevel,
    };
  }

  async function exportPayload(): Promise<ProgressBackupPayload> {
    const { db, record } = await setUp();
    record(true, "strict");
    new UserPreferencesRepository(db as any).saveUserPreferences({
      ...DEFAULT_USER_PREFERENCES,
      examLevel: "strict",
    });
    return new ProgressBackupRepository(db).exportProgressSnapshot(1_700_000_000_000);
  }

  test("brings the chosen level and the passed level to another device", async () => {
    const json = serializeProgressBackup(await exportPayload());
    expect(await restoreElsewhere(json, "lenient")).toEqual({
      passedLevel: "strict",
      examLevel: "strict",
    });
  });

  test.each([
    ["missing", undefined],
    ["invalid", "easy"],
  ])("a file with a %s level keeps the pass and the local choice", async (_label, level) => {
    const payload = JSON.parse(serializeProgressBackup(await exportPayload()));
    payload.examResults[0].passedLevel = level;
    for (const row of payload.appMeta) {
      if (row.key !== "user_preferences") continue;
      row.value = JSON.stringify({ ...JSON.parse(row.value), examLevel: level });
    }
    expect(await restoreElsewhere(JSON.stringify(payload), "lenient")).toEqual({
      passedLevel: null,
      examLevel: "lenient",
    });
  });

  test("the stored row holds the level itself", async () => {
    const { db, record } = await setUp();
    record(true, "lenient");
    const row = db.select().from(examResults).where(eq(examResults.examKey, EXAM_KEY)).get();
    expect(row?.passedLevel).toBe("lenient");
  });
});
