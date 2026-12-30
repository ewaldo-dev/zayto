import { SrsCardRow } from "../../../src/db/schema";
import { calculateNextSrsState, deriveRatingFromPerformance } from "../../../src/engine/srs";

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

describe("SRS Engine", () => {
  test("deriveRatingFromPerformance rates correctness only", () => {
    expect(deriveRatingFromPerformance(false)).toBe(1);
    expect(deriveRatingFromPerformance(true)).toBe(3);
  });

  test("same rating gives the same interval at any response time", () => {
    const card = makeCard({
      status: "review",
      stability: 4,
      intervalDays: 4,
      repetitions: 2,
      correctStreak: 2,
      totalReviews: 2,
      totalCorrect: 2,
    });
    const planFor = (responseTimeMs: number) => {
      const next = calculateNextSrsState({
        card,
        rating: 3,
        responseTimeMs,
        nowMs: 1_700_000_000_000,
      });
      return { ...next, avgResponseMs: undefined };
    };

    const reference = planFor(5000);
    expect(reference.intervalDays).toBe(10);
    for (const responseTimeMs of [400, 2199, 2401, 6501, 8001, 60_000]) {
      expect(planFor(responseTimeMs)).toEqual(reference);
    }
  });

  test("five Good reviews do not diverge by speed", () => {
    const intervalsAt = (responseTimeMs: number): number[] => {
      let card = makeCard();
      return Array.from({ length: 5 }, () => {
        const next = calculateNextSrsState({
          card,
          rating: 3,
          responseTimeMs,
          nowMs: 1_700_000_000_000,
        });
        card = makeCard({ ...next });
        return next.intervalDays;
      });
    };

    expect(intervalsAt(12_000)).toEqual(intervalsAt(1000));
  });

  test("new card progresses through learning -> review -> mastered", () => {
    const now = 1_700_000_000_000;
    const r1 = calculateNextSrsState({
      card: makeCard(),
      rating: 4,
      responseTimeMs: 1800,
      nowMs: now,
    });
    expect(r1.status).toBe("learning");
    expect(r1.repetitions).toBe(1);
    expect(r1.intervalDays).toBe(3);

    const r2 = calculateNextSrsState({
      card: makeCard({ ...r1 }),
      rating: 4,
      responseTimeMs: 1700,
      nowMs: now,
    });
    expect(r2.status).toBe("review");
    expect(r2.repetitions).toBe(2);
    expect(r2.intervalDays).toBe(7);

    const r3 = calculateNextSrsState({
      card: makeCard({ ...r2 }),
      rating: 4,
      responseTimeMs: 1600,
      nowMs: now,
    });
    expect(r3.intervalDays).toBeGreaterThanOrEqual(21);

    const r4 = calculateNextSrsState({
      card: makeCard({ ...r3 }),
      rating: 4,
      responseTimeMs: 1600,
      nowMs: now,
    });
    expect(r4.status).toBe("mastered");
  });

  test("incorrect answer resets repetitions and correctStreak and increments lapses", () => {
    const r = calculateNextSrsState({
      card: makeCard({
        status: "review",
        repetitions: 3,
        correctStreak: 3,
        intervalDays: 14,
        lapses: 1,
      }),
      rating: 1,
      responseTimeMs: 5000,
      nowMs: 1_700_000_000_000,
    });
    expect(r.status).toBe("learning");
    expect(r.repetitions).toBe(0);
    expect(r.correctStreak).toBe(0);
    expect(r.lapses).toBe(2);
    expect(r.intervalDays).toBe(0);
  });
});
