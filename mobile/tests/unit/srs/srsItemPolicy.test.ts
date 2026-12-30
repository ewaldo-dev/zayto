import { getSrsItemPolicy } from "../../../src/engine/srsItemPolicy";

describe("getSrsItemPolicy", () => {
  test.each([
    ["word", undefined, 0.9, 3],
    ["letter", "base_letter", 0.95, 2],
    ["letter", "variant", 0.95, 1],
    ["vowel", "vowel", 0.95, 1],
  ] as const)("%s (%s) is schedulable", (itemType, kind, retention, requiredPillars) => {
    expect(getSrsItemPolicy(itemType, kind)).toEqual({
      retention,
      requiredPillars,
      schedulable: true,
    });
  });

  test("a letter without a known kind needs the base letter pillars", () => {
    expect(getSrsItemPolicy("letter").requiredPillars).toBe(2);
  });

  test("a vowel needs one pillar without a kind", () => {
    expect(getSrsItemPolicy("vowel").requiredPillars).toBe(1);
  });

  test("sentences and conjugations are not schedulable", () => {
    expect(getSrsItemPolicy("sentence").schedulable).toBe(false);
    expect(getSrsItemPolicy("conjugation").schedulable).toBe(false);
  });
});
