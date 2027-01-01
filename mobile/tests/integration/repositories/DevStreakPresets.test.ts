import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sql-js";
import { openBundledDbCopy } from "../../../scripts/device/presetSeedSql";
import {
  analyticsRepository,
  storeReviewRepository,
  streakMomentRepository,
  studyContentRepository,
} from "../../../src/core/db/repositories";
import { STREAK_MOMENT_META_KEY } from "../../../src/core/db/repositories/StreakMomentRepository";
import { getDb } from "../../../src/db/client";
import * as schema from "../../../src/db/schema";
import {
  computeProfileFingerprint,
  resolveDevExperienceConfig,
} from "../../../src/dev/devConfigResolver";
import type { DevPresetName } from "../../../src/dev/devPresets";
import { DevSeedRepository } from "../../../src/dev/DevSeedRepository";
import { getLevelProgress } from "../../../src/engine/levels";
import { endSession } from "../../../src/engine/sessionFeedback";
import { recordExerciseAttempt, recordLessonCompletion } from "../../../src/engine/tracker";
import { hydrateStoreFromReplacedProgress } from "../../../src/features/backup/engine/hydrateStoreFlags";
import { isPostSessionOfferDue } from "../../../src/features/post-session/engine/postSessionOfferEngine";
import { loadReviewBatch } from "../../../src/features/review/model/reviewBatchLoader";
import { MAX_STORE_REVIEW_PROMPTS } from "../../../src/features/store-review/model/storeReviewPolicy";
import {
  finishStreakMoment,
  leaveThroughStreakMoment,
} from "../../../src/features/streak-moment/engine/streakMomentEngine";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("../../../src/db/client", () => ({ getDb: jest.fn() }));
jest.mock("../../../src/features/feedback/engine/sentrySetup", () => ({
  syncSentryActivation: jest.fn(),
}));
jest.mock("../../../src/engine/audio", () => ({ suraytAudio: { stop: jest.fn() } }));
jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));

const NOON = new Date(2027, 0, 20, 12, 0);

const PRESETS: {
  preset: DevPresetName;
  kind: string;
  streak: number;
  coveredDates?: string[];
}[] = [
  { preset: "streak_day_1", kind: "first", streak: 1 },
  { preset: "streak_day_5", kind: "daily", streak: 5 },
  { preset: "streak_rest_day", kind: "daily", streak: 6, coveredDates: ["2027-01-19"] },
  { preset: "streak_after_break", kind: "return", streak: 1 },
  { preset: "streak_milestone", kind: "milestone", streak: 7 },
  { preset: "streak_long", kind: "milestone", streak: 365 },
];

describe("presets for the streak screen, on the bundled content", () => {
  let sqlDb: Awaited<ReturnType<typeof openBundledDbCopy>>;
  const store = () => useAppStore.getState();

  const apply = (preset: DevPresetName) => {
    const profile = resolveDevExperienceConfig({ enabled: true, preset }, {});
    new DevSeedRepository().applyProfile(profile, computeProfileFingerprint(profile), NOON);
    hydrateStoreFromReplacedProgress();
  };

  /** The round behind "Herhaal 1 kaart" on Start, until the result is left. */
  const practise = async () => {
    const batch = loadReviewBatch("due", true, false, []);
    expect(batch.steps).toHaveLength(1);
    const [card] = analyticsRepository.getDueReviewQueue(10, NOON.getTime());
    await recordExerciseAttempt({
      itemId: card.word.id,
      skillPillar: "serto_reading",
      isCorrect: true,
      responseTimeMs: 1000,
      immediateLevelUpModal: false,
    });
    await recordLessonCompletion(15);
    endSession(true);
    const offerDue = isPostSessionOfferDue();
    leaveThroughStreakMoment(() => undefined);
    return { offerDue, moment: store().activeStreakMoment };
  };

  beforeEach(async () => {
    jest.useFakeTimers({ now: NOON, doNotFake: ["setImmediate", "nextTick"] });
    sqlDb = await openBundledDbCopy();
    (getDb as jest.Mock).mockReturnValue(drizzle(sqlDb, { schema }));
  });

  afterEach(() => {
    finishStreakMoment();
    useAppStore.setState(useAppStore.getInitialState(), true);
    sqlDb.close();
    jest.useRealTimers();
  });

  test.each(PRESETS)(
    "$preset: one card on Start leads to the $kind screen with $streak",
    async ({ preset, kind, streak, coveredDates = [] }) => {
      apply(preset);
      expect(studyContentRepository.getOnboardingPreferences().completed).toBe(true);
      const { level: levelBefore, xpRemaining } = getLevelProgress(store().totalXp);
      // Day 1 starts at zero like a real learner, and there the streak follows a level-up.
      if (kind !== "first") expect(xpRemaining).toBeGreaterThan(200);

      const { offerDue, moment } = await practise();

      expect(offerDue).toBe(false);
      expect(moment).toMatchObject({ kind, currentStreak: streak, coveredDates });
      expect(getLevelProgress(store().totalXp).level).toBe(levelBefore);
      // An asked-for store review would keep the streak screen away for ten minutes.
      expect(storeReviewRepository.getState()).toMatchObject({
        promptCount: MAX_STORE_REVIEW_PROMPTS,
        lastPromptedAtMs: null,
      });
    }
  );

  test("the same preset shows the screen again on the same day", async () => {
    apply("streak_day_5");
    expect((await practise()).moment).not.toBeNull();
    finishStreakMoment();
    expect(streakMomentRepository.getLastShownIso()).toBe("2027-01-20");

    apply("streak_day_5");

    expect(streakMomentRepository.getLastShownIso()).toBeNull();
    expect((await practise()).moment).toMatchObject({ kind: "daily", currentStreak: 5 });
  });

  test("every other preset clears the day of the streak screen too", () => {
    streakMomentRepository.markShown("2027-01-20");
    apply("mid_phase_1");
    const rows = getDb()
      .select()
      .from(schema.appMeta)
      .where(eq(schema.appMeta.key, STREAK_MOMENT_META_KEY))
      .all();
    expect(rows).toEqual([]);
  });
});
