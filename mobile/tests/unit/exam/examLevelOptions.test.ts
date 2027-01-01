import {
  DEFAULT_EXAM_LEVEL,
  EXAM_LEVEL_HINT_NL,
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

  test("asks half of every pillar, rounded up", () => {
    expect([3, 4, 5, 6, 10, 11].map(getRequiredPillarCorrect)).toEqual([2, 2, 3, 3, 5, 6]);
  });

  test("a strict total always includes half of every pillar", () => {
    const realExams = [
      [3, 3, 6],
      [4, 6, 10],
      [4, 5, 11],
      [5, 5, 5, 5],
      [6, 6, 6, 6],
    ];
    for (const pillars of realExams) {
      const total = pillars.reduce((sum, size) => sum + size, 0);
      const mistakes = total - getRequiredCorrect("strict", total);
      for (const size of pillars) {
        expect(size - mistakes).toBeGreaterThanOrEqual(getRequiredPillarCorrect(size));
      }
    }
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
    expect(getRequiredPillarCorrect(total)).toBe(0);
  });

  test("starts on normal and names a level without the exam size", () => {
    expect(DEFAULT_EXAM_LEVEL).toBe("normal");
    expect(EXAM_LEVELS.map(getExamLevelSummaryNl)).toEqual([
      "Soepel (65%)",
      "Normaal (75%)",
      "Streng (90%)",
    ]);
  });

  test("the choice explains the rule for every section", () => {
    expect(EXAM_LEVEL_HINT_NL).toContain("bij elk onderdeel minstens de helft");
  });

  test("the choice says that it counts for script lessons too", () => {
    expect(EXAM_LEVEL_HINT_NL).toContain("schriftlessen en toetsen");
  });

  test("accepts only known levels", () => {
    expect(EXAM_LEVELS.every(isExamLevel)).toBe(true);
    for (const value of ["easy", "toString", "", null, undefined, 75]) {
      expect(isExamLevel(value)).toBe(false);
    }
  });
});
