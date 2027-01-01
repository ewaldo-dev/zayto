import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sql-js";
import { buildPresetSeed, openBundledDbCopy } from "../../../scripts/device/presetSeedSql";
import { lessonRepository, skippedCheckRepository } from "../../../src/core/db/repositories";
import { getDb } from "../../../src/db/client";
import * as schema from "../../../src/db/schema";
import {
  computeProfileFingerprint,
  resolveDevExperienceConfig,
} from "../../../src/dev/devConfigResolver";
import { DevSeedRepository } from "../../../src/dev/DevSeedRepository";
import type { WordLessonStep } from "../../../src/engine/lessonSession";
import { persistLessonStepAttempt } from "../../../src/features/lesson/model/lessonAnswerPersister";
import { loadSkippedCheckSteps } from "../../../src/features/lesson/model/skippedCheckSteps";

jest.mock("../../../src/db/client", () => ({
  getDb: jest.fn(),
}));

/** Seeds the real bundled curriculum, as the app does. */
async function seed(preset: string) {
  const sqlDb = await openBundledDbCopy();
  const db = drizzle(sqlDb, { schema });
  jest.mocked(getDb).mockReturnValue(db as never);
  const profile = resolveDevExperienceConfig({ enabled: true, preset: preset as never }, {});
  const repository = new DevSeedRepository(db as never);
  const apply = () => repository.applyProfile(profile, computeProfileFingerprint(profile));
  apply();
  return { db, apply };
}

function nextLessonId(): string {
  const next = lessonRepository.getAllWithProgress().find((lesson) => lesson.orderIndex === 5);
  return next!.id;
}

const answer = (step: WordLessonStep, isCorrect: boolean) =>
  persistLessonStepAttempt({ step, isCorrect, responseTimeMs: 1200, d1OutcomesBySentence: {} });

describe("skipped_word_check preset", () => {
  test("opens with a confirmation and a new check of the same skipped chapter", async () => {
    const { db } = await seed("skipped_word_check");
    const state = skippedCheckRepository.readState();
    const [waitingId] = Object.keys(state.pending);

    const checks = loadSkippedCheckSteps(nextLessonId(), []);

    expect(checks).toHaveLength(2);
    expect(checks[0].word.id).toBe(waitingId);
    expect(state.checked[checks[1].word.id]).toBeUndefined();
    expect(checks[1].check).toEqual(checks[0].check);
    expect(checks.every((step) => step.options.length === 4)).toBe(true);
    const wrong = Object.entries(state.checked).filter(([, entry]) => entry.wrong);
    expect(wrong).toHaveLength(2);
    for (const [wordId] of wrong) {
      const logs = db
        .select()
        .from(schema.srsReviewLogs)
        .where(eq(schema.srsReviewLogs.itemId, wordId))
        .orderBy(asc(schema.srsReviewLogs.id))
        .all();
      expect(logs.map((log) => log.isCorrect)).toEqual([0, 1]);
    }
  });

  test("recommends the chapter after one more mistake", async () => {
    await seed("skipped_word_check");
    const [, fresh] = loadSkippedCheckSteps(nextLessonId(), []);

    expect(skippedCheckRepository.takeRecommendation()).toBeNull();
    await answer(fresh, false);

    expect(skippedCheckRepository.takeRecommendation()).toBe(fresh.check!.lessonId);
  });

  test("reseeding and other presets start without earlier checks", async () => {
    const { apply } = await seed("skipped_word_check");
    const seeded = skippedCheckRepository.readState();
    const [first] = loadSkippedCheckSteps(nextLessonId(), []);
    await answer(first, true);

    apply();
    expect(skippedCheckRepository.readState().pending).toEqual(seeded.pending);

    const other = resolveDevExperienceConfig({ enabled: true, preset: "phase_skipped" }, {});
    new DevSeedRepository(getDb() as never).applyProfile(other, computeProfileFingerprint(other));
    expect(skippedCheckRepository.readState().checked).toEqual({});
  });

  test("travels to an installed app through the emulator seed", async () => {
    const { sql } = await buildPresetSeed("skipped_word_check");

    expect(sql).toContain("'skipped_word_check'");
    expect(sql).toContain("pending");
  });
});
