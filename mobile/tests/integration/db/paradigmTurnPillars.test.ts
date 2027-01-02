import { drizzle } from "drizzle-orm/sql-js";
import type { Database as SqlJsDatabase } from "sql.js";
import { openBundledDbCopy } from "../../../scripts/device/presetSeedSql";
import {
  inspectProgressBackup,
  serializeProgressBackup,
} from "../../../src/core/backup/progressBackupModel";
import { ParadigmProgressRepository } from "../../../src/core/db/repositories/ParadigmProgressRepository";
import { ProgressBackupRepository } from "../../../src/core/db/repositories/ProgressBackupRepository";
import { rebuildItemPillars } from "../../../src/core/db/repositories/srsMaintenanceQueries";
import { TrackerRepository } from "../../../src/core/db/repositories/TrackerRepository";
import { ensureRuntimeTables } from "../../../src/db/clientSchemaBootstrap";
import * as schema from "../../../src/db/schema";
import { calculateNextSrsState } from "../../../src/engine/srs";
import { getSrsItemPolicy } from "../../../src/engine/srsItemPolicy";
import { createRawSqliteAdapter } from "../../setup/rawSqliteAdapter";

const PARADIGM_ID = "par_a1bc_i_present";
const DAY_1 = new Date(2026, 5, 10, 10).getTime();
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

type Pillar = "vocabulary" | "grammar_roots";
const BOTH: Pillar[] = ["vocabulary", "grammar_roots"];

describe("logs and pillars of a paradigm turn", () => {
  let sqlDb: SqlJsDatabase;
  let db: ReturnType<typeof drizzle<typeof schema>>;
  let tracker: TrackerRepository;
  let backup: ProgressBackupRepository;
  let progress: ParadigmProgressRepository;

  beforeEach(async () => {
    sqlDb = await openBundledDbCopy();
    ensureRuntimeTables(createRawSqliteAdapter(sqlDb), { enableWal: false });
    db = drizzle(sqlDb, { schema });
    tracker = new TrackerRepository(db as any);
    backup = new ProgressBackupRepository(db as any);
    progress = new ParadigmProgressRepository(db as any);
  });

  afterEach(() => sqlDb.close());

  function turn(nowMs: number, isCardCorrect: boolean, passedPillars: Pillar[]) {
    const rating = isCardCorrect ? 3 : 1;
    tracker.applyParadigmTurn(
      {
        paradigmId: PARADIGM_ID,
        rating,
        isCardCorrect,
        passedPillars,
        formOutcomes: [{ person: "3sg_m", isCorrect: isCardCorrect }],
        responseTimeMs: 3000,
        nowMs,
        todayIso: "2026-06-10",
        xpEarned: 5,
        studySeconds: 5,
        isLessonCompletion: false,
      },
      ({ card, itemType, attemptType }) => ({
        nextState: calculateNextSrsState({
          card,
          policy: getSrsItemPolicy(itemType),
          rating,
          attemptType,
          responseTimeMs: 3000,
          nowMs,
        }),
        meaningQualified: 1,
      })
    );
  }

  const logs = () =>
    db
      .select()
      .from(schema.srsReviewLogs)
      .all()
      .map((log) => `${log.attemptType}:${log.skillPillar}:${log.isCorrect}`);
  const pillars = () =>
    db
      .select()
      .from(schema.srsItemPillars)
      .all()
      .map((row) => `${row.skillPillar}@${row.passedAt}`)
      .sort();

  function expectSamePillarsAfterRestore() {
    const live = pillars();
    rebuildItemPillars(db);
    expect(pillars()).toEqual(live);
    const file = inspectProgressBackup(serializeProgressBackup(backup.exportProgressSnapshot()));
    if (file.status !== "ok") throw new Error(file.status);
    backup.resetAllUserProgress();
    expect(pillars()).toEqual([]);
    backup.restoreProgressSnapshot(file.payload, "import");
    expect(pillars()).toEqual(live);
  }

  test.each<[string, boolean, Pillar[], string[], Pillar[]]>([
    ["both skills", true, BOTH, ["scheduled:grammar_roots:1", "extra_practice:vocabulary:1"], BOTH],
    ["production only", true, ["grammar_roots"], ["scheduled:grammar_roots:1"], ["grammar_roots"]],
    ["recognition only", true, ["vocabulary"], ["scheduled:vocabulary:1"], ["vocabulary"]],
    ["passed without a skill", true, [], ["scheduled:vocabulary:1"], ["vocabulary"]],
    ["failed", false, [], ["scheduled:vocabulary:0"], []],
    ["failed with a skill", false, ["vocabulary"], ["scheduled:vocabulary:0"], []],
  ])("%s: logs and pillars agree, also after a restore", (_name, passed, skills, rows, kept) => {
    turn(DAY_1, passed, skills);
    expect(logs()).toEqual(rows);
    expect(pillars()).toEqual(kept.map((pillar) => `${pillar}@${DAY_1}`).sort());
    expectSamePillarsAfterRestore();
  });

  test("only the first log carries the planning values", () => {
    turn(DAY_1, true, BOTH);
    const [planned, extra] = db.select().from(schema.srsReviewLogs).all();
    expect(planned.stabilityAfter).toEqual(expect.any(Number));
    expect(extra.reviewedAt).toBe(planned.reviewedAt);
    expect(extra.stabilityAfter).toBeNull();
  });

  test("a second turn on the same day plans nothing, and its mistake clears no skill", () => {
    turn(DAY_1, true, BOTH);
    turn(DAY_1 + HOUR_MS, false, []);
    expect(logs().filter((log) => log.startsWith("scheduled"))).toHaveLength(1);
    expect(pillars()).toHaveLength(2);
    expectSamePillarsAfterRestore();
  });

  test("a planned mistake clears every skill, and later turns prove them again", () => {
    turn(DAY_1, true, BOTH);
    turn(DAY_1 + 5 * DAY_MS, false, []);
    expect(pillars()).toEqual([]);
    turn(DAY_1 + 7 * DAY_MS, true, ["grammar_roots"]);
    expect(pillars()).toEqual([`grammar_roots@${DAY_1 + 7 * DAY_MS}`]);
    expectSamePillarsAfterRestore();
  });

  test("an import with a duplicate form rolls back, and an older file without forms works", () => {
    turn(DAY_1, true, BOTH);
    const payload = backup.exportProgressSnapshot();
    const [form] = payload.paradigmFormProgress!;
    expect(() =>
      backup.restoreProgressSnapshot({ ...payload, paradigmFormProgress: [form, form] }, "import")
    ).toThrow("incomplete");
    expect(progress.getFormProgress(PARADIGM_ID)).toHaveLength(1);

    const { paradigmFormProgress: _forms, ...older } = payload;
    backup.restoreProgressSnapshot(older, "import");
    expect(progress.getFormProgress(PARADIGM_ID)).toEqual([]);
    expect(pillars()).toHaveLength(2);
  });

  test("a reset paradigm no longer counts as learned", () => {
    expect(progress.hasLearnedSrsCard(PARADIGM_ID)).toBe(false);
    turn(DAY_1, false, []);
    expect(progress.hasLearnedSrsCard(PARADIGM_ID)).toBe(false);
    turn(DAY_1 + 2 * DAY_MS, true, BOTH);
    expect(progress.hasLearnedSrsCard(PARADIGM_ID)).toBe(true);
    backup.resetAllUserProgress();
    expect(progress.hasLearnedSrsCard(PARADIGM_ID)).toBe(false);
  });
});
