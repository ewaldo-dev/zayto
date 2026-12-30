import { SrsCardRow } from "../../../src/db/schema";
import {
  calculateNextSrsState,
  convertLegacyCard,
  deriveAutomaticRating,
  SrsTransitionInput,
} from "../../../src/engine/srs";
import { intervalForRetention } from "../../../src/engine/fsrs5";
import { getLocalMidnight } from "../../../src/core/utils/localDate";
import { getSrsItemPolicy } from "../../../src/engine/srsItemPolicy";
import { isStruggling } from "../../../src/engine/srsStruggle";

const DAY_MS = 86_400_000;
const NOW = 1_700_000_000_000;
const NEUTRAL_DIFFICULTY = 5.28243442;

function makeCard(overrides: Partial<SrsCardRow> = {}): SrsCardRow {
  return {
    itemId: "w_slomo",
    itemType: "word",
    status: "new",
    easinessFactor: 2.5,
    stability: 0,
    difficulty: 5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    correctStreak: 0,
    totalReviews: 0,
    totalCorrect: 0,
    avgResponseMs: 0,
    lastReviewedAt: null,
    nextReviewAt: 0,
    meaningQualified: 0,
    archivedAt: null,
    ...overrides,
  };
}

/** A word reviewed `daysAgo` days ago, due `interval` days after that. */
function makeReviewedCard(
  stability: number,
  daysAgo: number,
  overrides: Partial<SrsCardRow> = {}
): SrsCardRow {
  const intervalDays = Math.max(1, Math.round(stability) || 1);
  const lastReviewedAt = NOW - daysAgo * DAY_MS;
  return makeCard({
    status: "review",
    stability,
    difficulty: NEUTRAL_DIFFICULTY,
    intervalDays,
    repetitions: 3,
    correctStreak: 3,
    totalReviews: 3,
    totalCorrect: 3,
    avgResponseMs: 2000,
    lastReviewedAt,
    nextReviewAt: lastReviewedAt + intervalDays * DAY_MS,
    ...overrides,
  });
}

function transition(card: SrsCardRow, input: Partial<SrsTransitionInput> = {}) {
  return calculateNextSrsState({
    card,
    policy: getSrsItemPolicy(card.itemType),
    rating: 3,
    attemptType: "scheduled",
    responseTimeMs: 2000,
    nowMs: NOW,
    ...input,
  });
}

describe("rating", () => {
  test.each([
    [false, false, 1],
    [false, true, 1],
    [true, true, 2],
    [true, false, 3],
  ])("correct %s with help %s rates %s", (isCorrect, wasAssisted, rating) => {
    expect(deriveAutomaticRating(isCorrect, wasAssisted)).toBe(rating);
  });

  test("same rating gives the same plan at any response time", () => {
    const planFor = (responseTimeMs: number) => ({
      ...transition(makeReviewedCard(4, 4), { responseTimeMs }),
      avgResponseMs: undefined,
    });
    const reference = planFor(5000);
    expect(reference.intervalDays).toBe(14);
    for (const responseTimeMs of [400, 2199, 2401, 6501, 8001, 60_000]) {
      expect(planFor(responseTimeMs)).toEqual(reference);
    }
  });

  test("five Good reviews do not diverge by speed", () => {
    const intervalsAt = (responseTimeMs: number): number[] => {
      let card = makeCard();
      let nowMs = NOW;
      return Array.from({ length: 5 }, () => {
        const next = transition(card, { responseTimeMs, nowMs });
        card = makeCard({ ...next });
        nowMs = next.nextReviewAt;
        return next.intervalDays;
      });
    };
    expect(intervalsAt(1000)).toEqual([3, 11, 35, 101, 269]);
    expect(intervalsAt(12_000)).toEqual(intervalsAt(1000));
  });
});

describe("scheduled answers", () => {
  test("a new word answered correctly returns after three days, a letter after one", () => {
    const word = transition(makeCard());
    expect(word).toMatchObject({
      status: "learning",
      intervalDays: 3,
      repetitions: 1,
      correctStreak: 1,
      lapses: 0,
      totalReviews: 1,
      totalCorrect: 1,
      lastReviewedAt: NOW,
      nextReviewAt: NOW + 3 * DAY_MS,
    });
    expect(word.stability).toBeCloseTo(3.173, 6);
    expect(word.difficulty).toBeCloseTo(NEUTRAL_DIFFICULTY, 6);
    expect(transition(makeCard({ itemType: "letter" })).intervalDays).toBe(1);
  });

  test("a new word answered wrongly returns the next day and is not learned", () => {
    const next = transition(makeCard(), { rating: 1 });
    expect(next).toMatchObject({
      status: "learning",
      intervalDays: 1,
      repetitions: 0,
      correctStreak: 0,
      lapses: 1,
      nextReviewAt: NOW + DAY_MS,
    });
    expect(next.stability).toBeCloseTo(0.40255, 6);
  });

  test("the second review on its due day grows the interval by the memory model", () => {
    const first = transition(makeCard(), { nowMs: NOW - 3 * DAY_MS });
    const second = transition(makeCard({ ...first }));
    expect(second.stability).toBeCloseTo(10.7389, 3);
    expect(second).toMatchObject({ status: "review", intervalDays: 11, repetitions: 2 });
  });

  test("reviewing early gains less than reviewing on time", () => {
    const early = transition(makeReviewedCard(20, 2)).stability;
    const onTime = transition(makeReviewedCard(20, 20)).stability;
    const late = transition(makeReviewedCard(20, 60)).stability;
    expect(early).toBeGreaterThan(20);
    expect(onTime).toBeGreaterThan(early);
    expect(late).toBeGreaterThan(onTime);
  });

  test("a lapse shortens the interval but keeps the word learned", () => {
    const next = transition(makeReviewedCard(20, 20, { difficulty: 5.5, repetitions: 6 }), {
      rating: 1,
    });
    expect(next.stability).toBeCloseTo(2.95144276, 5);
    expect(next.difficulty).toBeCloseTo(6.94321487, 5);
    expect(next).toMatchObject({
      status: "learning",
      intervalDays: 3,
      repetitions: 6,
      lapses: 1,
      correctStreak: 0,
      nextReviewAt: NOW + 3 * DAY_MS,
    });
  });

  test("the first correct review after a lapse restores the review status", () => {
    const lapsed = makeReviewedCard(3, 3, { status: "learning", correctStreak: 0, lapses: 1 });
    expect(transition(lapsed).status).toBe("review");
  });

  test("never plans further ahead than a year", () => {
    expect(transition(makeReviewedCard(5000, 400)).intervalDays).toBe(365);
  });

  test("crossing midnight after twenty minutes barely moves a new word", () => {
    const card = makeCard({ ...transition(makeCard(), { nowMs: NOW - 20 * 60_000 }) });
    const correct = transition(card);
    expect(correct.stability).toBeCloseTo(3.21178937, 6);
    expect(correct.intervalDays).toBe(3);
    const wrong = transition(card, { rating: 1 });
    expect(wrong.stability).toBeCloseTo(0.85122468, 6);
    expect(wrong.lapses).toBe(1);
  });
});

describe("unusable stored values", () => {
  test.each([NaN, Infinity, 0, -3])("stability %p counts as a first review", (stability) => {
    const next = transition(makeReviewedCard(stability, 4));
    expect(next.stability).toBeCloseTo(3.173, 6);
    expect(next.intervalDays).toBe(3);
  });

  test.each([NaN, 0, 40])("difficulty %p never breaks the plan", (difficulty) => {
    const next = transition(makeReviewedCard(5, 5, { difficulty }));
    expect(next.difficulty).toBeGreaterThanOrEqual(1);
    expect(next.difficulty).toBeLessThanOrEqual(10);
    expect(Number.isFinite(next.stability)).toBe(true);
  });

  test("a missing review date counts as reviewed on time", () => {
    const next = transition(makeReviewedCard(4, 0, { lastReviewedAt: null, intervalDays: 4 }));
    expect(next.stability).toBeCloseTo(13.7593, 3);
  });

  test("a review date in the future counts as just reviewed and is corrected", () => {
    const next = transition(makeReviewedCard(10, -400));
    expect(next.stability).toBeCloseTo(10, 6);
    expect(next.lastReviewedAt).toBe(NOW);
    expect(next.nextReviewAt).toBe(NOW + 10 * DAY_MS);
  });
});

describe("retries", () => {
  const lapsed = makeCard({
    ...transition(makeCard(), { rating: 1, nowMs: NOW - 60_000 }),
  });

  test("a correct retry only marks the word as learned", () => {
    const next = transition(lapsed, { attemptType: "retry", responseTimeMs: 1000 });
    const { easinessFactor, itemId, itemType, meaningQualified, archivedAt, ...stored } = lapsed;
    expect(next).toEqual({ ...stored, repetitions: 1, avgResponseMs: 1700 });
  });

  test("no attempt leaves a correctly answered card at zero repetitions", () => {
    // `planHiddenCardRevival` relies on this: such a card can only come from the old model.
    for (const attemptType of ["scheduled", "extra_practice", "retry"] as const) {
      for (const rating of [1, 2, 3] as const) {
        for (const start of [makeCard(), lapsed, makeReviewedCard(20, 5)]) {
          const next = transition(start, { attemptType, rating });
          if (next.totalCorrect > 0) expect(next.repetitions).toBeGreaterThan(0);
        }
      }
    }
  });

  test("a wrong retry changes nothing but the average response time", () => {
    const card = makeReviewedCard(20, 5);
    const next = transition(card, { attemptType: "retry", rating: 1 });
    expect(next).toMatchObject({
      stability: 20,
      difficulty: card.difficulty,
      intervalDays: 20,
      nextReviewAt: card.nextReviewAt,
      lastReviewedAt: card.lastReviewedAt,
      repetitions: 3,
      lapses: 0,
      correctStreak: 3,
      totalReviews: 3,
    });
  });
});

describe("extra practice on the same day", () => {
  const today = (stability: number, overrides: Partial<SrsCardRow> = {}) =>
    makeReviewedCard(stability, 0.01, overrides);

  test("a correct answer counts, but leaves the plan alone", () => {
    const card = today(3.173, { status: "learning", repetitions: 1, correctStreak: 1 });
    const next = transition(card, { attemptType: "extra_practice" });
    expect(next).toMatchObject({
      status: "review",
      stability: 3.173,
      difficulty: card.difficulty,
      intervalDays: 3,
      nextReviewAt: card.nextReviewAt,
      repetitions: 2,
      correctStreak: 2,
      totalReviews: 4,
      totalCorrect: 4,
      lastReviewedAt: NOW,
    });
  });

  test("a word that lapsed today stays in learning until its next planned review", () => {
    const card = today(3, { status: "learning", correctStreak: 0, lapses: 1 });
    expect(transition(card, { attemptType: "extra_practice" }).status).toBe("learning");
  });

  test("a wrong answer brings a stable word back tomorrow without a lapse", () => {
    const card = today(100, { nextReviewAt: NOW + 80 * DAY_MS });
    const next = transition(card, { attemptType: "extra_practice", rating: 1 });
    expect(next).toMatchObject({
      status: "review",
      stability: 100,
      lapses: 0,
      correctStreak: 0,
      intervalDays: 1,
      nextReviewAt: NOW + DAY_MS,
    });
  });

  test.each([1, 3] as const)("a card still due today moves to tomorrow (rating %i)", (rating) => {
    const card = today(3, { nextReviewAt: NOW + 1000 });
    const next = transition(card, { attemptType: "extra_practice", rating });
    expect(next.nextReviewAt).toBe(getLocalMidnight(NOW, 1));
  });
});

describe("difficult items", () => {
  const extra = (card: SrsCardRow, minutes: number, rating: 1 | 3 = 3): SrsCardRow => ({
    ...card,
    ...transition(card, { attemptType: "extra_practice", rating, nowMs: NOW + minutes * 60_000 }),
  });
  const planned = (card: SrsCardRow, rating: 1 | 3, nowMs = NOW): SrsCardRow => ({
    ...card,
    ...transition(card, { rating, nowMs }),
  });
  const cram = (card: SrsCardRow) => extra(extra(extra(card, 2), 3), 4);

  test("a planned mistake is not worked off by cramming the same day", () => {
    const crammed = cram(planned(makeReviewedCard(20, 20), 1));
    expect(crammed.correctStreak).toBe(3);
    expect(isStruggling(crammed)).toBe(true);
    expect(isStruggling(planned(crammed, 3, crammed.nextReviewAt))).toBe(false);
  });

  test("an extra mistake is not worked off by cramming the same day", () => {
    const crammed = cram(extra(planned(makeReviewedCard(20, 20), 3), 1, 1));
    expect(crammed).toMatchObject({ status: "review", correctStreak: 3 });
    expect(isStruggling(crammed)).toBe(true);
    expect(isStruggling(planned(crammed, 3, crammed.nextReviewAt))).toBe(false);
  });

  test("an item without mistakes is never difficult", () => {
    expect(isStruggling(planned(makeCard(), 3))).toBe(false);
  });
});

describe("convertLegacyCard", () => {
  const legacy = {
    status: "review" as const,
    intervalDays: 10,
    repetitions: 3,
    totalCorrect: 3,
    lastReviewedAt: NOW,
    nextReviewAt: NOW + 10 * DAY_MS,
  };

  test("keeps the current interval of words and letters", () => {
    expect(convertLegacyCard({ ...legacy, intervalDays: 21 }, 0.9).stability).toBeCloseTo(21, 6);
    const letter = convertLegacyCard(legacy, 0.95);
    expect(letter.stability).toBeCloseTo(21.7126, 4);
    expect(letter.difficulty).toBeCloseTo(NEUTRAL_DIFFICULTY, 6);
    expect(intervalForRetention(letter.stability, 0.95, 365)).toBe(10);
  });

  test("gives a lapsed card the start value", () => {
    const card = { ...legacy, status: "learning" as const, intervalDays: 0, repetitions: 0 };
    expect(convertLegacyCard(card, 0.9)).toMatchObject({ stability: 0.40255 });
  });

  test("replaces the stored mastered status and derives a missing review date", () => {
    expect(convertLegacyCard({ ...legacy, status: "mastered" }, 0.9).status).toBe("review");
    expect(convertLegacyCard({ ...legacy, lastReviewedAt: null }, 0.9).lastReviewedAt).toBe(NOW);
    expect(
      convertLegacyCard({ ...legacy, lastReviewedAt: null, nextReviewAt: 0 }, 0.9).lastReviewedAt
    ).toBeNull();
  });
});
