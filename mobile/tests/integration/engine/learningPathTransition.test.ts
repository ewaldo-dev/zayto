import { eq } from "drizzle-orm";
import { LearningStartRepository } from "../../../src/core/db/repositories/LearningStartRepository";
import { learningStartRepository } from "../../../src/core/db/repositories";
import { LEARNING_START_META_KEY } from "../../../src/core/backup/progressBackupModel";
import {
  applyProgressImport,
  getCurrentProgressSummary,
} from "../../../src/core/backup/progressBackupTransfer";
import { resetProgressAndDeleteBackup } from "../../../src/core/backup/progressBackupService";
import { appMeta, examSessions } from "../../../src/db/schema";
import {
  computeProfileFingerprint,
  resolveDevExperienceConfig,
} from "../../../src/dev/devConfigResolver";
import type { DevPresetName } from "../../../src/dev/devPresets";
import { DevSeedRepository } from "../../../src/dev/DevSeedRepository";
import { runLearningPathTransition } from "../../../src/engine/learningPathTransition";
import { dumpProgress, openRenewedLearner, readOldBackup } from "../../helpers/renewedLearner";
import { renewedLessonId, useRenewedPath } from "../../helpers/renewedPath";

jest.mock("../../../src/db/client", () => ({
  getDb: jest.fn(),
  checkpointDatabaseWal: jest.fn(),
}));
jest.mock("../../../src/core/backup/progressBackupStorage", () => ({
  writeVerifiedSafetyCopy: () => "copy.json",
  pruneSafetyCopies: jest.fn(),
  writeBackupSnapshotFile: () => true,
  backupSnapshotFileExists: () => false,
  deleteBackupSnapshotFile: jest.fn(),
  deleteLocalBackupCopies: jest.fn(),
}));

type Learner = Awaited<ReturnType<typeof openRenewedLearner>>;
let app: Learner;

async function open(learner: string | null, isRenewed = true) {
  app = await openRenewedLearner(learner);
  if (isRenewed) useRenewedPath();
}
const readRow = () =>
  app.db.select().from(appMeta).where(eq(appMeta.key, LEARNING_START_META_KEY)).get()?.value;
const writeRow = (value: unknown) =>
  app.db
    .insert(appMeta)
    .values({ key: LEARNING_START_META_KEY, value: JSON.stringify(value) })
    .onConflictDoUpdate({ target: appMeta.key, set: { value: JSON.stringify(value) } })
    .run();
const CHOSEN = { phase: 103, advice: 101, origin: "chosen", noticePending: false } as const;

function addSession(examKey: string) {
  app.db
    .insert(examSessions)
    .values({
      examKey,
      examType: examKey.startsWith("chapter_") ? "chapter" : "phase",
      questionsJson: "[]",
      startedAt: 1,
      timeLimitSec: 60,
    })
    .run();
}

beforeEach(() => jest.spyOn(console, "warn").mockImplementation(() => undefined));
afterEach(() => {
  jest.restoreAllMocks();
  app.sqlDb.close();
});

describe("the gate of the live path", () => {
  it("writes nothing at startup, after a restore, or after a reset", async () => {
    await open("phase_4_done", false);
    const before = dumpProgress(app.sqlDb);
    runLearningPathTransition();
    expect(dumpProgress(app.sqlDb)).toEqual(before);

    const payload = readOldBackup("phase_4_done");
    payload.appMeta.push({ key: LEARNING_START_META_KEY, value: JSON.stringify(CHOSEN) });
    expect(applyProgressImport(payload)).toBe("restored");
    expect(readRow()).toBeUndefined();

    resetProgressAndDeleteBackup();
    expect(readRow()).toBeUndefined();
  });
});

describe("moving a learner to the renewed path", () => {
  it.each([
    ["phase_skipped", 102, true],
    ["phase_2_done", 103, true],
    ["phase_4_done", 104, true],
    ["almost_done", 104, true],
    ["beginner", 101, false],
    ["fresh_onboarded", 101, false],
    [null, 101, false],
  ])("%s starts at phase %i", async (learner, phase, noticePending) => {
    await open(learner);
    runLearningPathTransition();
    expect(learningStartRepository.getStartPoint()).toEqual({
      phase,
      advice: phase,
      origin: noticePending ? "transition" : "onboarding",
      noticePending,
    });
  });

  it("starts at the gap of a learner who missed a phase", async () => {
    await open("part_2_done");
    app.sqlDb.exec(`UPDATE srs_cards SET repetitions = 0, meaning_qualified = 0 WHERE item_id IN
      (SELECT word_id FROM lesson_words WHERE lesson_id IN ('path_03', 'path_04'))`);
    app.sqlDb.exec("DELETE FROM exam_results WHERE exam_key LIKE 'phase_%'");
    runLearningPathTransition();
    expect(learningStartRepository.getStartPhaseId()).toBe(102);
  });

  it("counts the words of a passed old phase exam, without booking them", async () => {
    await open("phase_2_done");
    app.sqlDb.exec(`INSERT INTO exam_results (exam_key, exam_type, passed, best_score, attempts)
      VALUES ('phase_3', 'phase', 1, 90, 1)`);
    const cards = dumpProgress(app.sqlDb).srs_cards;
    runLearningPathTransition();
    expect(learningStartRepository.getStartPhaseId()).toBe(104);
    expect(dumpProgress(app.sqlDb).srs_cards).toEqual(cards);
  });

  it("gives the same result the second time and keeps everything else", async () => {
    await open("phase_4_done");
    const before = dumpProgress(app.sqlDb);
    runLearningPathTransition();
    const after = dumpProgress(app.sqlDb);
    runLearningPathTransition();
    expect(dumpProgress(app.sqlDb)).toEqual(after);
    const { app_meta: _a, ...kept } = after;
    const { app_meta: _b, ...original } = before;
    expect(kept).toEqual(original);
  });

  it("keeps the start point that the learner chose", async () => {
    await open("phase_4_done");
    writeRow(CHOSEN);
    runLearningPathTransition();
    expect(learningStartRepository.getStartPoint()).toEqual(CHOSEN);
  });

  it("closes only the exams of the old path", async () => {
    await open("phase_2_done");
    const kept = ["phase_script", "phase_102", `chapter_${renewedLessonId(3)}`];
    ["phase_3", "chapter_lesson_03_slomo", ...kept].forEach(addSession);
    runLearningPathTransition();
    const keys = app.db.select().from(examSessions).all();
    expect(keys.map((session) => session.examKey).sort()).toEqual([...kept].sort());
  });

  it("changes nothing when it fails halfway, and succeeds the next time", async () => {
    await open("phase_4_done");
    addSession("phase_3");
    const before = dumpProgress(app.sqlDb);
    const failing = jest
      .spyOn(LearningStartRepository.prototype as never, "writeStartPoint")
      .mockImplementation((() => {
        throw new Error("disk full");
      }) as never);
    runLearningPathTransition();
    expect(dumpProgress(app.sqlDb)).toEqual(before);

    failing.mockRestore();
    runLearningPathTransition();
    expect(learningStartRepository.getStartPhaseId()).toBe(104);
  });

  it("waits while the new chapters are not in the database yet", async () => {
    await open("phase_4_done");
    app.sqlDb.exec("DELETE FROM lessons WHERE id LIKE 'path_%'");
    runLearningPathTransition();
    expect(readRow()).toBeUndefined();
  });
});

describe("backup, reset, and presets on the renewed path", () => {
  it("takes the start point along in the backup", async () => {
    await open("phase_4_done");
    writeRow(CHOSEN);
    const payload = app.backup.exportProgressSnapshot(1);
    writeRow({ ...CHOSEN, phase: 105 });
    expect(applyProgressImport(payload)).toBe("restored");
    expect(learningStartRepository.getStartPoint()).toEqual(CHOSEN);
  });

  it.each(["import", "startup"] as const)(
    "calculates again after a %s without a valid start point",
    async (mode) => {
      await open("phase_4_done");
      for (const broken of [undefined, JSON.stringify({ ...CHOSEN, phase: 3 })]) {
        writeRow(CHOSEN);
        const payload = readOldBackup("phase_2_done");
        if (broken) payload.appMeta.push({ key: LEARNING_START_META_KEY, value: broken });
        app.backup.restoreProgressSnapshot(payload, mode);
        expect(readRow()).toBeUndefined();
        runLearningPathTransition();
        expect(learningStartRepository.getStartPoint()).toMatchObject({
          phase: 103,
          origin: "transition",
        });
      }
    }
  );

  it("starts at the beginning after a reset, also after new lessons and a restart", async () => {
    await open("phase_4_done");
    runLearningPathTransition();
    resetProgressAndDeleteBackup();
    const fresh = { phase: 101, advice: 101, origin: "onboarding", noticePending: false };
    expect(learningStartRepository.getStartPoint()).toEqual(fresh);
    expect(getCurrentProgressSummary()).toBeNull();

    app.backup.restoreProgressSnapshot(
      { ...readOldBackup("phase_4_done"), appMeta: app.backup.exportProgressSnapshot(1).appMeta },
      "startup"
    );
    runLearningPathTransition();
    expect(learningStartRepository.getStartPoint()).toEqual(fresh);
  });

  it("calculates again after another developer preset", async () => {
    await open("phase_4_done");
    runLearningPathTransition();
    const seed = (preset: DevPresetName) => {
      const profile = resolveDevExperienceConfig({ enabled: true, preset }, {});
      new DevSeedRepository(app.db as never).applyProfile(
        profile,
        computeProfileFingerprint(profile),
        new Date()
      );
    };
    seed("fresh_onboarded");
    expect(readRow()).toBeUndefined();
    runLearningPathTransition();
    expect(learningStartRepository.getStartPhaseId()).toBe(101);
  });
});
