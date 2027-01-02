import { drizzle } from "drizzle-orm/sql-js";
import type { Database } from "sql.js";
import { openBundledDbCopy } from "../../../scripts/device/presetSeedSql";
import { LEARNING_START_META_KEY } from "../../../src/core/backup/progressBackupModel";
import { learningStartRepository } from "../../../src/core/db/repositories";
import { ProgressBackupRepository } from "../../../src/core/db/repositories/ProgressBackupRepository";
import { getDb } from "../../../src/db/client";
import * as schema from "../../../src/db/schema";
import {
  computeProfileFingerprint,
  resolveDevExperienceConfig,
} from "../../../src/dev/devConfigResolver";
import { DEV_PRESET_NAMES, type DevPresetName } from "../../../src/dev/devPresets";
import { DevSeedRepository } from "../../../src/dev/DevSeedRepository";
import { LEARNING_PATH } from "../../../src/engine/learningPathDefinition";
import {
  getLearningPath,
  setRenewedChaptersAvailable,
} from "../../../src/engine/learningPathMeta";
import {
  chooseLearningPath,
  runLearningPathTransition,
} from "../../../src/engine/learningPathTransition";
import { readLearningProgress } from "../../../src/engine/learningProgressReader";
import { RENEWED_LEARNING_PATH } from "../../../src/engine/renewedLearningPath";
import { openPreviousContentDb } from "../../helpers/previousContentDb";
import { readOldBackup } from "../../helpers/renewedLearner";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));

/** Something to learn or test, so not "completed" and not missing. */
const NEXT_STEP = /^(lesson|script_\w+|\w+_exam)$/;

let sqlDb: Database;

async function open(openDb: () => Promise<Database> = openBundledDbCopy) {
  sqlDb = await openDb();
  const db = drizzle(sqlDb, { schema });
  jest.mocked(getDb).mockReturnValue(db as never);
  return db;
}

afterEach(() => {
  sqlDb.close();
  setRenewedChaptersAvailable(false);
});

const count = (sql: string) => Number(sqlDb.exec(sql)[0].values[0][0]);

describe("choosing the path from the database", () => {
  it("takes the 57 chapters when they are there", async () => {
    await open();
    setRenewedChaptersAvailable(false);
    chooseLearningPath();
    expect(getLearningPath()).toBe(RENEWED_LEARNING_PATH);
  });

  it("keeps the previous path while the content update did not succeed", async () => {
    await open(openPreviousContentDb);
    setRenewedChaptersAvailable(true);
    chooseLearningPath();
    expect(getLearningPath()).toBe(LEARNING_PATH);
  });
});

describe("learners of the previous path on the 57 chapters", () => {
  it.each([
    ["fresh_onboarded", 101],
    ["beginner", 101],
    ["phase_skipped", 101],
    ["two_exams_open", 101],
    ["phase_2_done", 101],
    ["phase_4_done", 104],
    ["part_2_done", 110],
    ["almost_done", 112],
  ])("%s keeps all progress and starts at phase %i", async (learner, phase) => {
    const db = await open();
    const backup = new ProgressBackupRepository(db as never);
    backup.restoreProgressSnapshot(readOldBackup(learner), "import");
    const before = backup.exportProgressSnapshot(0);

    runLearningPathTransition();

    expect(learningStartRepository.getStartPhaseId()).toBe(phase);
    const after = backup.exportProgressSnapshot(0);
    for (const table of ["srsCards", "examResults", "dailyActivity", "studyMilestones"] as const) {
      expect(after[table]).toEqual(before[table]);
    }
    expect(readLearningProgress().primaryAction?.kind).toMatch(NEXT_STEP);
  });
});

describe("developer presets on the 57 chapters", () => {
  const seed = async (preset: DevPresetName) => {
    const db = await open();
    const profile = resolveDevExperienceConfig({ enabled: true, preset }, {});
    new DevSeedRepository(db as never).applyProfile(
      profile,
      computeProfileFingerprint(profile),
      new Date("2026-12-29T12:00:00.000Z")
    );
    runLearningPathTransition();
    return profile;
  };

  it.each(DEV_PRESET_NAMES)("%s gives a working learner", async (preset) => {
    const profile = await seed(preset);
    expect(profile.enabled).toBe(true);
    expect(count(`SELECT COUNT(*) FROM app_meta WHERE key = '${LEARNING_START_META_KEY}'`)).toBe(1);
    expect(readLearningProgress().primaryAction?.kind).toMatch(
      preset === "advanced_all" ? /^completed$/ : NEXT_STEP
    );
  });

  it("renewed_path is a learner who just left the previous path", async () => {
    await seed("renewed_path");
    expect(learningStartRepository.isNoticePending()).toBe(true);
    expect(count("SELECT COUNT(*) FROM exam_results WHERE exam_key GLOB 'phase_[1-4]'")).toBe(4);
  });

  it("phase_4_done has passed the first four phases of this path", async () => {
    await seed("phase_4_done");
    expect(count("SELECT COUNT(*) FROM exam_results WHERE exam_key GLOB 'phase_10[1-4]'")).toBe(4);
    expect(count("SELECT COUNT(*) FROM exam_results WHERE exam_key GLOB 'chapter_lesson_p*'")).toBe(
      18
    );
  });
});
