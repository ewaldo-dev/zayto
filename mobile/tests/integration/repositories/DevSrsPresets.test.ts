import type { Database } from "sql.js";
import { eq } from "drizzle-orm";
import { drizzle, type SQLJsDatabase } from "drizzle-orm/sql-js";
import { openBundledDbCopy } from "../../../scripts/device/presetSeedSql";
import {
  AlphabetRepository,
  AnalyticsRepository,
  DueReviewCard,
  MissedWordsRepository,
  TrackerRepository,
  WordRepository,
} from "../../../src/core/db/repositories";
import { addLocalDays, toLocalIsoDate } from "../../../src/core/utils/localDate";
import * as schema from "../../../src/db/schema";
import { SkillPillar, srsCards, srsReviewLogs } from "../../../src/db/schema";
import {
  computeProfileFingerprint,
  resolveDevExperienceConfig,
} from "../../../src/dev/devConfigResolver";
import { DevStartupConfig } from "../../../src/dev/devPresets";
import { DevSeedRepository } from "../../../src/dev/DevSeedRepository";
import { calculateNextSrsState } from "../../../src/engine/srs";
import { getSrsItemPolicy } from "../../../src/engine/srsItemPolicy";
import {
  buildMixedReviewBatch,
  getReviewStepItemId,
} from "../../../src/features/review/model/reviewBatchBuilder";
import { resolvePracticeSuggestion } from "../../../src/features/dashboard/model/practiceSuggestionModel";
import { resolvePlannedReviewCounts } from "../../../src/features/review/model/reviewDueModel";

const NOON = new Date(2026, 11, 29, 12, 0, 0);

describe("dev presets for SRS planning on the bundled content", () => {
  let sqlDb: Database;
  let db: SQLJsDatabase<typeof schema>;
  let analytics: AnalyticsRepository;

  beforeEach(async () => {
    sqlDb = await openBundledDbCopy();
    db = drizzle(sqlDb, { schema });
    analytics = new AnalyticsRepository(db as never);
  });

  afterEach(() => sqlDb.close());

  function seed(config: Omit<DevStartupConfig, "enabled">, now = NOON) {
    const profile = resolveDevExperienceConfig({ enabled: true, ...config }, {});
    new DevSeedRepository(db as never).applyProfile(
      profile,
      computeProfileFingerprint(profile),
      now
    );
  }

  const readCard = (itemId: string) =>
    db.select().from(srsCards).where(eq(srsCards.itemId, itemId)).get()!;

  const readLastLog = (itemId: string) =>
    db
      .select()
      .from(srsReviewLogs)
      .where(eq(srsReviewLogs.itemId, itemId))
      .all()
      .sort((a, b) => b.reviewedAt - a.reviewedAt)[0];

  function answer(itemId: string, skillPillar: SkillPillar, isCorrect: boolean, nowMs: number) {
    const rating = isCorrect ? 3 : 1;
    const responseTimeMs = 1500;
    new TrackerRepository(db as never).applyExerciseAttempt(
      {
        itemId,
        skillPillar,
        rating,
        isCorrect,
        responseTimeMs,
        nowMs,
        todayIso: toLocalIsoDate(new Date(nowMs)),
        xpEarned: 5,
        studySeconds: 2,
      },
      ({ card, itemType, attemptType }) => ({
        nextState: calculateNextSrsState({
          card,
          policy: getSrsItemPolicy(itemType),
          rating,
          attemptType,
          responseTimeMs,
          nowMs,
        }),
        meaningQualified: card.meaningQualified,
      })
    );
  }

  /** The due round as the review screen builds it. */
  function buildRound(nowMs: number) {
    const wordDue = analytics.countDueWords(nowMs);
    const scriptDue = analytics.getDueScriptReviewCount(nowMs);
    const planned = resolvePlannedReviewCounts(wordDue, scriptDue);
    const alphabet = new AlphabetRepository(db as never);
    return buildMixedReviewBatch({
      mode: "due",
      silentMode: false,
      writingMuted: false,
      wordDue,
      scriptDue,
      wordCards: analytics.getDueReviewQueue(planned.wordCount, nowMs),
      scriptCards: analytics.getDueScriptReviewQueue(planned.scriptCount, nowMs),
      wordPool: new WordRepository(db as never).getDistractorPool(80),
      allLetters: alphabet.getAllLetters("syriac"),
      allVowels: alphabet.getAllVowels(),
      planned,
    }).steps;
  }

  test.each([
    ["at noon", NOON],
    ["just after midnight", new Date(2026, 11, 29, 1, 0, 0)],
  ])("review_due plans the next review with the first answer (%s)", (_label, now) => {
    seed({ preset: "review_due" }, now);
    const nowMs = now.getTime();
    const queue = analytics.getDueReviewQueue(10, nowMs);
    expect(queue).toHaveLength(8);

    const [first, second] = queue.filter((card) => card.correctStreak > 0);
    const before = readCard(first.word.id);
    answer(first.word.id, "serto_reading", true, nowMs);
    expect(readLastLog(first.word.id).attemptType).toBe("scheduled");
    expect(readCard(first.word.id).stability).toBeGreaterThan(before.stability);

    answer(second.word.id, "serto_reading", false, nowMs);
    expect(readCard(second.word.id)).toMatchObject({ lapses: 1, status: "learning" });
  });

  test("reminder_words_due still opens with a reading question a day later", () => {
    seed({ preset: "reminder_words_due" });
    const [firstStep] = buildRound(addLocalDays(NOON.getTime(), 1));
    expect(firstStep.type).toBe("serto_only_to_nl");
    expect(readCard(getReviewStepItemId(firstStep)).lapses).toBe(2);
  });

  test.each([
    ["at noon", NOON],
    ["just after midnight", new Date(2026, 11, 29, 0, 1, 0)],
  ])("missed_today offers today's mistakes first, then the reviews (%s)", (_label, now) => {
    seed({ preset: "missed_today" }, now);
    const nowMs = now.getTime();
    const missed = new MissedWordsRepository(db as never);
    const suggest = () => {
      const planned = resolvePlannedReviewCounts(
        analytics.countDueWords(nowMs),
        analytics.getDueScriptReviewCount(nowMs)
      );
      return resolvePracticeSuggestion({ kind: "lesson" } as never, {
        missedWordIds: missed.getMissedTodayIds(nowMs),
        reviewCount: planned.totalCount,
        reviewLoad: analytics.getForgettingLoad(planned.wordCount, planned.scriptCount, nowMs),
      });
    };

    const ids = missed.getMissedTodayIds(nowMs);
    expect(ids).toHaveLength(3);
    expect(analytics.getReviewCardsByIds(ids)).toHaveLength(3);
    expect(analytics.countDueWords(nowMs)).toBe(8);
    expect(suggest()?.kind).toBe("missed");

    ids.forEach((id) => missed.markRecovered(id, nowMs + 1));
    expect(suggest()?.kind).toBe("review");
  });

  test("srs_backlog fills a round by tier and forgetting rate, plus the most forgotten", () => {
    seed({ preset: "srs_backlog" });
    const nowMs = NOON.getTime();
    expect(analytics.countDueWords(nowMs)).toBe(32);

    const describeCard = ({ word }: DueReviewCard) =>
      `tier ${word.priorityTier}, stability ${readCard(word.id).stability}`;
    expect(analytics.getDueReviewQueue(10, nowMs).map(describeCard)).toEqual([
      ...Array(8).fill("tier 1, stability 3"),
      ...Array(2).fill("tier 3, stability 5"),
    ]);
  });

  test("srs_mastery holds every mastery state and lets answers change it", () => {
    seed({ preset: "srs_mastery" });
    const nowMs = NOON.getTime();
    expect(analytics.getVocabularyBreakdown(nowMs)).toMatchObject({
      masteredCount: 6,
      almostMasteredCount: 4,
      dueNowCount: 8,
    });

    const readDue = () => analytics.getDueReviewQueue(10, nowMs);
    const almostMastered = readDue().filter((card) => card.status === "almost_mastered");
    const missingPillars = almostMastered.map(({ passedPillars }) =>
      passedPillars.includes("listening") ? "serto_reading" : "listening"
    );
    expect([...missingPillars].sort()).toEqual([
      "listening",
      "listening",
      "serto_reading",
      "serto_reading",
    ]);
    almostMastered.forEach(({ word }, idx) => answer(word.id, missingPillars[idx], true, nowMs));
    expect(analytics.getVocabularyBreakdown(nowMs)).toMatchObject({
      masteredCount: 10,
      almostMasteredCount: 0,
    });

    const [expired] = readDue().filter((card) => card.status === "review");
    answer(expired.word.id, "vocabulary", true, nowMs);
    expect(analytics.getVocabularyBreakdown(nowMs).masteredCount).toBe(11);

    const [mastered] = readDue().filter((card) => card.status === "mastered");
    answer(mastered.word.id, "vocabulary", false, nowMs);
    expect(analytics.getVocabularyBreakdown(nowMs).masteredCount).toBe(10);
    const pillars = db.select().from(schema.srsItemPillars).all();
    expect(pillars.filter(({ itemId }) => itemId === mastered.word.id)).toEqual([]);
  });

  test("a word group that needs too many words fails instead of shrinking", () => {
    expect(() =>
      seed({
        chapters: { 1: "passed" },
        srsWordGroups: [{ count: 999, stability: 5, answeredDaysAgo: 5, pillars: ["vocabulary"] }],
      })
    ).toThrow(/needs 999 learned words \(tier any\)/);
  });
});
