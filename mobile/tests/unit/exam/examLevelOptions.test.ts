import {
  DEFAULT_EXAM_LEVEL,
  EXAM_LEVELS,
  getExamLevelSummaryNl,
  getRequiredCorrect,
  getRequiredPillarCorrect,
  isExamLevel,
} from "../../../src/core/config/examLevelOptions";

describe("examLevelOptions", () => {
  test.each([
    ["lenient", [8, 13, 16]],
    ["normal", [9, 15, 18]],
    ["strict", [11, 18, 22]],
  ] as const)("%s asks a fixed number of 12, 20 and 24 questions", (level, expected) => {
    expect([12, 20, 24].map((total) => getRequiredCorrect(level, total))).toEqual(expected);
  });

  test.each([
    ["lenient", [2, 2, 3, 3, 5]],
    ["normal", [2, 3, 3, 4, 6]],
    ["strict", [2, 3, 3, 4, 6]],
  ] as const)("%s asks a minimum per pillar of 3, 4, 5, 6 and 10", (level, expected) => {
    expect([3, 4, 5, 6, 10].map((total) => getRequiredPillarCorrect(level, total))).toEqual(
      expected
    );
  });

  test("never rounds a score up to the pass mark", () => {
    // 11/17 shows as 65% and 26/29 as 90%, but both are below the mark.
    expect(getRequiredCorrect("lenient", 17)).toBe(12);
    expect(getRequiredCorrect("strict", 29)).toBe(27);
  });

  test("is the smallest count that reaches the percentage, for every exam size", () => {
    const pcts = { lenient: 65, normal: 75, strict: 90 } as const;
    for (const level of EXAM_LEVELS) {
      for (let total = 1; total <= 200; total++) {
        const required = getRequiredCorrect(level, total);
        expect(required * 100).toBeGreaterThanOrEqual(pcts[level] * total);
        expect((required - 1) * 100).toBeLessThan(pcts[level] * total);
      }
    }
  });

  test.each([0, -3])("asks nothing of %i questions", (total) => {
    expect(getRequiredCorrect("strict", total)).toBe(0);
    expect(getRequiredPillarCorrect("strict", total)).toBe(0);
  });

  test("starts on normal and names a level without the exam size", () => {
    expect(DEFAULT_EXAM_LEVEL).toBe("normal");
    expect(EXAM_LEVELS.map(getExamLevelSummaryNl)).toEqual([
      "Soepel (65%)",
      "Normaal (75%)",
      "Streng (90%)",
    ]);
  });

  test("accepts only known levels", () => {
    expect(EXAM_LEVELS.every(isExamLevel)).toBe(true);
    for (const value of ["easy", "toString", "", null, undefined, 75]) {
      expect(isExamLevel(value)).toBe(false);
    }
  });
});
