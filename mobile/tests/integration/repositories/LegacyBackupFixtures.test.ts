import fs from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/sql-js";
import { openBundledDbCopy } from "../../../scripts/device/presetSeedSql";
import { inspectProgressBackup } from "../../../src/core/backup/progressBackupModel";
import { ProgressBackupRepository } from "../../../src/core/db/repositories/ProgressBackupRepository";
import { getDb } from "../../../src/db/client";
import * as schema from "../../../src/db/schema";
import { readLearningProgress } from "../../../src/engine/learningProgressReader";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));

/**
 * Backups of learners on the old path (content version 34). Later content and path changes must
 * keep restoring them. Regenerate only on purpose, see `scripts/device/backupFixtures.seed.ts`.
 */
const FIXTURE_DIR = path.resolve(__dirname, "../../fixtures/backups/content34");
const LEARNERS = [
  "fresh_onboarded",
  "beginner",
  "phase_2_done",
  "phase_4_done",
  "part_2_done",
  "almost_done",
  "phase_skipped",
  "two_exams_open",
];

describe("backups of learners on the old path", () => {
  test.each(LEARNERS)("%s restores and still has a next step", async (learner) => {
    const raw = fs.readFileSync(path.join(FIXTURE_DIR, `${learner}.json`), "utf8");
    const inspection = inspectProgressBackup(raw);
    if (inspection.status !== "ok") throw new Error(`Unreadable fixture: ${inspection.status}`);
    expect(inspection.droppedRows).toBe(0);

    const db = drizzle(await openBundledDbCopy(), { schema });
    jest.mocked(getDb).mockReturnValue(db as never);
    const repository = new ProgressBackupRepository(db as never);
    repository.restoreProgressSnapshot(inspection.payload, "import");
    const restored = repository.exportProgressSnapshot(0);

    expect(restored.srsCards).toHaveLength(inspection.payload.srsCards.length);
    expect(restored.examResults).toHaveLength(inspection.payload.examResults.length);
    expect(readLearningProgress().primaryAction).not.toBeNull();
  });
});
