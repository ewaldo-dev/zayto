import { drizzle } from "drizzle-orm/sql-js";
import type { Database as SqlJsDatabase } from "sql.js";
import { openBundledDbCopy } from "../../../scripts/device/presetSeedSql";
import { inspectProgressBackup } from "../../../src/core/backup/progressBackupModel";
import { AnalyticsRepository } from "../../../src/core/db/repositories/AnalyticsRepository";
import { ParadigmProgressRepository } from "../../../src/core/db/repositories/ParadigmProgressRepository";
import { ProgressBackupRepository } from "../../../src/core/db/repositories/ProgressBackupRepository";
import { TrackerRepository } from "../../../src/core/db/repositories/TrackerRepository";
import { reconcileSrsRegistry } from "../../../src/core/db/repositories/srsMaintenanceQueries";
import { ensureRuntimeTables } from "../../../src/db/clientSchemaBootstrap";
import { readSeedParadigms, replaceParadigms } from "../../../src/db/paradigmContent";
import * as schema from "../../../src/db/schema";
import { calculateNextSrsState } from "../../../src/engine/srs";
import { getSrsItemPolicy } from "../../../src/engine/srsItemPolicy";
import { createRawSqliteAdapter } from "../../setup/rawSqliteAdapter";

describe("Fase 2: paradigm storage, atomic turn transaction, backup, and schedulable flag", () => {
  let sqlDb: SqlJsDatabase;
  let db: ReturnType<typeof drizzle<typeof schema>>;
  let raw: ReturnType<typeof createRawSqliteAdapter>;
  let progressRepo: ParadigmProgressRepository;
  let trackerRepo: TrackerRepository;
  let analyticsRepo: AnalyticsRepository;
  let backupRepo: ProgressBackupRepository;

  beforeEach(async () => {
    sqlDb = await openBundledDbCopy();
    raw = createRawSqliteAdapter(sqlDb);
    ensureRuntimeTables(raw, { enableWal: false });
    db = drizzle(sqlDb, { schema });
    progressRepo = new ParadigmProgressRepository(db as any);
    trackerRepo = new TrackerRepository(db as any);
    analyticsRepo = new AnalyticsRepository(db as any);
    backupRepo = new ProgressBackupRepository(db as any);
  });

  afterEach(() => {
    sqlDb?.close();
  });

  test("preserves paradigm_form_progress across replaceParadigms even with foreign_keys ON", () => {
    const nowMs = Date.UTC(2026, 5, 10, 10, 0, 0);
    trackerRepo.applyParadigmTurn(
      {
        paradigmId: "par_a1bc_i_present",
        rating: 3,
        isCardCorrect: true,
        passedPillars: ["vocabulary", "grammar_roots"],
        formOutcomes: [
          { person: "3sg_m", isCorrect: true },
          { person: "3sg_f", isCorrect: false },
        ],
        responseTimeMs: 4500,
        nowMs,
        todayIso: "2026-06-10",
        xpEarned: 15,
        studySeconds: 20,
        isLessonCompletion: true,
      },
      ({ card, itemType, attemptType }) => ({
        nextState: calculateNextSrsState({
          card,
          policy: getSrsItemPolicy(itemType),
          rating: 3,
          attemptType,
          responseTimeMs: 4500,
          nowMs,
        }),
        meaningQualified: 1,
      })
    );

    const before = progressRepo.getFormProgress("par_a1bc_i_present");
    expect(before).toHaveLength(2);

    // Run content replacement with foreign_keys strictly ON
    sqlDb.exec("PRAGMA foreign_keys = ON;");
    const seed = readSeedParadigms(raw, new Set(["paradigms", "paradigm_forms", "app_meta"]))!;
    replaceParadigms(raw, seed);

    const after = progressRepo.getFormProgress("par_a1bc_i_present");
    expect(after).toHaveLength(2);
    expect(after.find((r) => r.person === "3sg_m")?.correctCount).toBe(1);
    expect(after.find((r) => r.person === "3sg_f")?.lastIsCorrect).toBe(0);
  });

  test("reconcileSrsRegistry keeps conjugation cards active and never archives them", () => {
    const nowMs = Date.UTC(2026, 5, 10, 10, 0, 0);
    trackerRepo.applyParadigmTurn(
      {
        paradigmId: "par_a1bc_i_present",
        rating: 3,
        isCardCorrect: true,
        passedPillars: ["vocabulary", "grammar_roots"],
        formOutcomes: [{ person: "3sg_m", isCorrect: true }],
        responseTimeMs: 3000,
        nowMs,
        todayIso: "2026-06-10",
        xpEarned: 15,
        studySeconds: 15,
        isLessonCompletion: true,
      },
      ({ card, itemType, attemptType }) => ({
        nextState: calculateNextSrsState({
          card,
          policy: getSrsItemPolicy(itemType),
          rating: 3,
          attemptType,
          responseTimeMs: 3000,
          nowMs,
        }),
        meaningQualified: 1,
      })
    );

    reconcileSrsRegistry(db);
    expect(progressRepo.hasActiveSrsCard("par_a1bc_i_present")).toBe(true);
  });

  test("extra_practice mistake never wipes earned pillars, while scheduled lapse clears them", () => {
    const day1 = Date.UTC(2026, 5, 10, 10, 0, 0);
    const day1Later = Date.UTC(2026, 5, 10, 15, 0, 0);
    const day2 = Date.UTC(2026, 5, 12, 10, 0, 0);

    const runTurn = (
      nowMs: number,
      todayIso: string,
      rating: 1 | 2 | 3,
      isCardCorrect: boolean,
      passedPillars: ("vocabulary" | "grammar_roots")[]
    ) =>
      trackerRepo.applyParadigmTurn(
        {
          paradigmId: "par_a1bc_i_present",
          rating,
          isCardCorrect,
          passedPillars,
          formOutcomes: [{ person: "3sg_m", isCorrect: isCardCorrect }],
          responseTimeMs: 3000,
          nowMs,
          todayIso,
          xpEarned: isCardCorrect ? 10 : 0,
          studySeconds: 10,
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

    // Day 1 scheduled Good -> earns both pillars
    runTurn(day1, "2026-06-10", 3, true, ["vocabulary", "grammar_roots"]);
    const pillarsAfterDay1 = db.select().from(schema.srsItemPillars).all();
    expect(pillarsAfterDay1.map((p) => p.skillPillar).sort()).toEqual([
      "grammar_roots",
      "vocabulary",
    ]);

    // Same day extra_practice mistake -> MUST NOT clear earned pillars!
    runTurn(day1Later, "2026-06-10", 1, false, []);
    const pillarsAfterExtra = db.select().from(schema.srsItemPillars).all();
    expect(pillarsAfterExtra.map((p) => p.skillPillar).sort()).toEqual([
      "grammar_roots",
      "vocabulary",
    ]);

    // Next day scheduled lapse -> clears pillars
    runTurn(day2, "2026-06-12", 1, false, []);
    const pillarsAfterLapse = db.select().from(schema.srsItemPillars).all();
    expect(pillarsAfterLapse).toEqual([]);
  });

  test("respects schedulable=false default in Fase 2 and returns due cards when enabled", () => {
    const day1 = Date.UTC(2026, 5, 10, 10, 0, 0);
    const futureDay = Date.UTC(2026, 6, 10, 10, 0, 0);

    trackerRepo.applyParadigmTurn(
      {
        paradigmId: "par_a1bc_i_present",
        rating: 3,
        isCardCorrect: true,
        passedPillars: ["vocabulary", "grammar_roots"],
        formOutcomes: [{ person: "3sg_m", isCorrect: true }],
        responseTimeMs: 3000,
        nowMs: day1,
        todayIso: "2026-06-10",
        xpEarned: 15,
        studySeconds: 10,
        isLessonCompletion: true,
      },
      ({ card, itemType, attemptType }) => ({
        nextState: calculateNextSrsState({
          card,
          policy: getSrsItemPolicy(itemType),
          rating: 3,
          attemptType,
          responseTimeMs: 3000,
          nowMs: day1,
        }),
        meaningQualified: 1,
      })
    );

    // Fase 2 keeps conjugation schedulable=false, so default due counts/queues return 0 / []
    expect(getSrsItemPolicy("conjugation").schedulable).toBe(false);
    expect(analyticsRepo.getDueParadigmReviewCount(futureDay)).toBe(0);
    expect(analyticsRepo.getDueParadigmReviewQueue(2, futureDay)).toEqual([]);

    // With explicit override (simulating Fase 4), due card surfaces cleanly
    expect(analyticsRepo.getDueParadigmReviewCount(futureDay, { ignoreSchedulable: true })).toBe(1);
    const dueCards = analyticsRepo.getDueParadigmReviewQueue(2, futureDay, {
      ignoreSchedulable: true,
    });
    expect(dueCards).toHaveLength(1);
    expect(dueCards[0].paradigmId).toBe("par_a1bc_i_present");
  });

  test("expires pattern visibility after 30 days of inactivity", () => {
    const day0 = Date.UTC(2026, 5, 1, 10, 0, 0);
    const day29 = day0 + 29 * 86_400_000;
    const day31 = day0 + 31 * 86_400_000;

    expect(progressRepo.isPatternRecentlySeen("verb_present_i", day0)).toBe(false);
    progressRepo.markPatternSeen("verb_present_i", day0);
    expect(progressRepo.isPatternRecentlySeen("verb_present_i", day29)).toBe(true);
    expect(progressRepo.isPatternRecentlySeen("verb_present_i", day31)).toBe(false);
  });

  test("exports and restores paradigm_form_progress cleanly in v1 progress backups", () => {
    const nowMs = Date.UTC(2026, 5, 10, 10, 0, 0);
    trackerRepo.applyParadigmTurn(
      {
        paradigmId: "par_a1bc_i_present",
        rating: 3,
        isCardCorrect: true,
        passedPillars: ["vocabulary", "grammar_roots"],
        formOutcomes: [
          { person: "3sg_m", isCorrect: true },
          { person: "1pl", isCorrect: false },
        ],
        responseTimeMs: 3000,
        nowMs,
        todayIso: "2026-06-10",
        xpEarned: 15,
        studySeconds: 10,
        isLessonCompletion: true,
      },
      ({ card, itemType, attemptType }) => ({
        nextState: calculateNextSrsState({
          card,
          policy: getSrsItemPolicy(itemType),
          rating: 3,
          attemptType,
          responseTimeMs: 3000,
          nowMs,
        }),
        meaningQualified: 1,
      })
    );

    const exported = backupRepo.exportProgressSnapshot(nowMs);
    expect(exported.paradigmFormProgress).toHaveLength(2);

    const inspected = inspectProgressBackup(JSON.stringify(exported));
    expect(inspected.status).toBe("ok");
    if (inspected.status !== "ok") return;

    backupRepo.resetAllUserProgress();
    expect(progressRepo.getFormProgress("par_a1bc_i_present")).toEqual([]);

    backupRepo.restoreProgressSnapshot(inspected.payload, "import");
    const restored = progressRepo.getFormProgress("par_a1bc_i_present");
    expect(restored).toHaveLength(2);
    expect(restored.find((r) => r.person === "3sg_m")?.correctCount).toBe(1);
    expect(restored.find((r) => r.person === "1pl")?.lastIsCorrect).toBe(0);
  });
});
