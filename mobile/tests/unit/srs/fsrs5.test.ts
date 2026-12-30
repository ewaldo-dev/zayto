import {
  FSRS5,
  FsrsGrade,
  forgettingRate,
  initialMemory,
  intervalForRetention,
  MemoryState,
  nextMemory,
  retrievability,
  sameDayMemory,
  stabilityForInterval,
} from "../../../src/engine/fsrs5";

const GRADES: readonly FsrsGrade[] = [1, 2, 3, 4];

/** Elapsed days at which a memory with this stability has decayed to the given recall chance. */
function elapsedForRecall(recall: number, stability: number): number {
  return (stability / (19 / 81)) * (recall ** -2 - 1);
}

function runChain(grades: readonly FsrsGrade[], retention: number) {
  let memory: MemoryState | null = null;
  let interval = 0;
  return grades.map((grade) => {
    memory = memory ? nextMemory(memory, interval, grade) : initialMemory(grade);
    interval = intervalForRetention(memory.stability, retention, 365);
    return { interval, stability: memory.stability };
  });
}

// Reference values come from the published ts-fsrs@4.7.1 package ("using FSRS-5.0") with
// enable_short_term: false, which rounds to 8 decimals.
describe("FSRS-5", () => {
  test("uses the 19 official default weights", () => {
    expect(FSRS5.weights).toEqual([
      0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925,
      1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
    ]);
  });

  test.each([
    [1, 0.40255, 7.1949],
    [2, 1.18385, 6.48830527],
    [3, 3.173, 5.28243442],
    [4, 15.69105, 3.22450159],
  ] as const)("first review with grade %i", (grade, stability, difficulty) => {
    const memory = initialMemory(grade);
    expect(memory.stability).toBeCloseTo(stability, 8);
    expect(memory.difficulty).toBeCloseTo(difficulty, 8);
  });

  test.each([
    { d: 2, recall: 0.8, grade: 2, stability: 14.12189062, difficulty: 3.29779462 },
    { d: 3, recall: 0.7, grade: 3, stability: 60.40439635, difficulty: 3.00103271 },
    { d: 4, recall: 0.6, grade: 4, stability: 208.97595604, difficulty: 3.02731127 },
    { d: 1, recall: 0.9, grade: 1, stability: 1.70284991, difficulty: 3.91759703 },
    { d: 2, recall: 0.8, grade: 1, stability: 1.97988166, difficulty: 4.58995655 },
    { d: 3, recall: 0.7, grade: 1, stability: 2.37599408, difficulty: 5.26231606 },
    { d: 4, recall: 0.6, grade: 1, stability: 2.88853913, difficulty: 5.93467559 },
  ] as const)("stability 5, D $d, R $recall, grade $grade", (vector) => {
    const next = nextMemory(
      { stability: 5, difficulty: vector.d },
      elapsedForRecall(vector.recall, 5),
      vector.grade
    );
    // The reference rounds R before use, which costs a few decimals on long intervals.
    expect(next.stability).toBeCloseTo(vector.stability, 4);
    expect(next.difficulty).toBeCloseTo(vector.difficulty, 7);
  });

  test("a lapse keeps part of the stability instead of restarting", () => {
    const next = nextMemory({ stability: 20, difficulty: 5.5 }, 20, 1);
    expect(next.stability).toBeCloseTo(2.95144276, 7);
    expect(next.difficulty).toBeCloseTo(6.94321487, 7);
  });

  test("a lapse never raises stability", () => {
    for (const stability of [0.05, 0.4, 1, 20]) {
      const next = nextMemory({ stability, difficulty: 5 }, stability * 10, 1);
      expect(next.stability).toBeLessThanOrEqual(stability);
    }
  });

  test.each([
    [1, 2.50514262, 6.60703511],
    [2, 4.19920687, 5.7994339],
    [3, 7.03885607, 4.99183271],
    [4, 11.79877447, 4.18423151],
  ] as const)("same-day update with grade %i", (grade, stability, difficulty) => {
    const next = sameDayMemory({ stability: 5, difficulty: 5 }, grade);
    expect(next.stability).toBeCloseTo(stability, 7);
    expect(next.difficulty).toBeCloseTo(difficulty, 7);
  });

  test("Good chain at 90% retention", () => {
    const chain = runChain([3, 3, 3, 3, 3, 3, 3], 0.9);
    expect(chain.map((step) => step.interval)).toEqual([3, 11, 35, 101, 269, 365, 365]);
    [3.173, 10.73892592, 34.57762416, 100.74831139].forEach((stability, index) => {
      expect(chain[index].stability).toBeCloseTo(stability, 4);
    });
  });

  test("Good chain at 95% retention follows the formula with a 1-day minimum", () => {
    const chain = runChain([3, 3, 3, 3, 3, 3, 3], 0.95);
    expect(chain.map((step) => step.interval)).toEqual([1, 3, 6, 12, 24, 45, 82]);
  });

  test("mixed grades", () => {
    const intervals = (grades: FsrsGrade[]) => runChain(grades, 0.9).map((step) => step.interval);
    expect(intervals([3, 2, 3, 3])).toEqual([3, 5, 15, 42]);
    expect(intervals([3, 3, 3, 3, 1, 3, 3])).toEqual([3, 11, 35, 101, 6, 16, 41]);
  });

  test.each([
    [0, 10, 1],
    [10, 10, 0.9],
    [5, 10, 0.946059],
    [90, 15, 0.644503],
  ])("recall chance after %i days at stability %i", (elapsedDays, stability, expected) => {
    expect(retrievability(elapsedDays, stability)).toBeCloseTo(expected, 5);
  });

  test("forgetting rate is highest for fresh memories", () => {
    expect(forgettingRate(1, 1)).toBeCloseTo(0.0855, 4);
    expect(forgettingRate(90, 15)).toBeCloseTo(0.0021, 4);
  });

  test("intervals stay within 1 day and the given maximum", () => {
    expect(intervalForRetention(0.01, 0.9, 365)).toBe(1);
    expect(intervalForRetention(1e9, 0.9, 365)).toBe(365);
  });

  test("stabilityForInterval inverts intervalForRetention", () => {
    expect(stabilityForInterval(10, 0.95)).toBeCloseTo(21.7126, 4);
    for (const interval of [1, 10, 21, 365]) {
      const stability = stabilityForInterval(interval, 0.95);
      expect(intervalForRetention(stability, 0.95, 365)).toBe(interval);
    }
  });

  test("treats a negative or invalid elapsed time as zero", () => {
    const memory = { stability: 5, difficulty: 5 };
    for (const elapsedDays of [-3, Number.NaN]) {
      expect(retrievability(elapsedDays, 5)).toBe(1);
      expect(nextMemory(memory, elapsedDays, 3)).toEqual(nextMemory(memory, 0, 3));
    }
  });

  test("stays finite and within bounds at the extremes", () => {
    for (const stability of [0.01, 1, 36500]) {
      for (const difficulty of [1, 10]) {
        for (const elapsedDays of [0, 1e6]) {
          for (const grade of GRADES) {
            const memory = { stability, difficulty };
            for (const next of [
              nextMemory(memory, elapsedDays, grade),
              sameDayMemory(memory, grade),
            ]) {
              expect(next.stability).toBeGreaterThanOrEqual(0.01);
              expect(next.stability).toBeLessThanOrEqual(36500);
              expect(next.difficulty).toBeGreaterThanOrEqual(1);
              expect(next.difficulty).toBeLessThanOrEqual(10);
            }
          }
        }
      }
    }
  });
});
