import {
  evaluateParadigmLessonOutcome,
  evaluateParadigmSrsTurn,
  type ParadigmQuestionOutcome,
} from "../../../src/features/paradigms/model/paradigmGradingModel";

function q(
  skill: "recognition" | "production",
  firstTryCorrect: boolean,
  wasAssisted = false
): ParadigmQuestionOutcome {
  return { skill, firstTryCorrect, wasAssisted };
}

describe("evaluateParadigmLessonOutcome", () => {
  test("decouples visual isEarned (>=50%) from FSRS rating on 8-question verb lessons", () => {
    // 4/8 (50%): earned for ADR-026 celebration, but Again (1) for FSRS
    const fourOfEight = evaluateParadigmLessonOutcome([
      q("recognition", true),
      q("recognition", true),
      q("recognition", false),
      q("recognition", false),
      q("production", true),
      q("production", true),
      q("production", false),
      q("production", false),
    ]);
    expect(fourOfEight.isEarned).toBe(true);
    expect(fourOfEight.rating).toBe(1);
    expect(fourOfEight.passedPillars).toEqual([]);

    // 6/8 (75%): Hard (2)
    const sixOfEight = evaluateParadigmLessonOutcome([
      q("recognition", true),
      q("recognition", true),
      q("recognition", true),
      q("recognition", false),
      q("production", true),
      q("production", true),
      q("production", true),
      q("production", false),
    ]);
    expect(sixOfEight.isEarned).toBe(true);
    expect(sixOfEight.rating).toBe(2);
    expect(sixOfEight.passedPillars).toEqual(["vocabulary", "grammar_roots"]);

    // 7/8 (87.5%) unassisted: Good (3)
    const sevenOfEight = evaluateParadigmLessonOutcome([
      q("recognition", true),
      q("recognition", true),
      q("recognition", true),
      q("recognition", true),
      q("production", true),
      q("production", true),
      q("production", true),
      q("production", false),
    ]);
    expect(sevenOfEight.isEarned).toBe(true);
    expect(sevenOfEight.rating).toBe(3);
    expect(sevenOfEight.passedPillars).toEqual(["vocabulary", "grammar_roots"]);
  });

  test("makes Hard (2) reachable on 3-question small paradigm lessons (2/3 = 66.7%)", () => {
    const twoOfThree = evaluateParadigmLessonOutcome([
      q("recognition", true),
      q("production", true),
      q("production", false),
    ]);
    expect(twoOfThree.isEarned).toBe(true);
    expect(twoOfThree.rating).toBe(2);
    expect(twoOfThree.passedPillars).toEqual(["vocabulary", "grammar_roots"]);

    const oneOfThree = evaluateParadigmLessonOutcome([
      q("recognition", true),
      q("production", false),
      q("production", false),
    ]);
    expect(oneOfThree.isEarned).toBe(false);
    expect(oneOfThree.rating).toBe(1);
    expect(oneOfThree.passedPillars).toEqual([]);
  });

  test("downgrades Good (3) to Hard (2) only when >= 50% of production tasks were assisted", () => {
    // 1 of 4 production assisted (25%) -> stays Good (3)
    const lightAssist = evaluateParadigmLessonOutcome([
      q("recognition", true),
      q("recognition", true),
      q("recognition", true),
      q("recognition", true),
      q("production", true, true),
      q("production", true, false),
      q("production", true, false),
      q("production", true, false),
    ]);
    expect(lightAssist.rating).toBe(3);

    // 2 of 4 production assisted (50%) -> capped at Hard (2)
    const heavyAssist = evaluateParadigmLessonOutcome([
      q("recognition", true),
      q("recognition", true),
      q("recognition", true),
      q("recognition", true),
      q("production", true, true),
      q("production", true, true),
      q("production", true, false),
      q("production", true, false),
    ]);
    expect(heavyAssist.rating).toBe(2);
  });
});

describe("evaluateParadigmSrsTurn", () => {
  test("handles 2-form paradigm turns (1 recognition + 1 production)", () => {
    expect(
      evaluateParadigmSrsTurn(2, [q("recognition", true), q("production", true)])
    ).toEqual({
      isCardCorrect: true,
      rating: 3,
      passedPillars: ["vocabulary", "grammar_roots"],
      failedPillars: [],
    });

    // 1/2 with production right -> Hard (2), only grammar_roots passed
    expect(
      evaluateParadigmSrsTurn(2, [q("recognition", false), q("production", true)])
    ).toEqual({
      isCardCorrect: true,
      rating: 2,
      passedPillars: ["grammar_roots"],
      failedPillars: ["vocabulary"],
    });

    // 1/2 with production wrong -> Again (1)
    expect(
      evaluateParadigmSrsTurn(2, [q("recognition", true), q("production", false)])
    ).toEqual({
      isCardCorrect: false,
      rating: 1,
      passedPillars: [],
      failedPillars: ["grammar_roots"],
    });

    // 0/2 -> Again (1)
    expect(
      evaluateParadigmSrsTurn(2, [q("recognition", false), q("production", false)])
    ).toEqual({
      isCardCorrect: false,
      rating: 1,
      passedPillars: [],
      failedPillars: ["vocabulary", "grammar_roots"],
    });
  });

  test("handles 3-question SRS turns with Hard (2) and weak-production protection", () => {
    // 3/3 -> Good (3)
    expect(
      evaluateParadigmSrsTurn(8, [
        q("recognition", true),
        q("recognition", true),
        q("production", true),
      ])
    ).toEqual({
      isCardCorrect: true,
      rating: 3,
      passedPillars: ["vocabulary", "grammar_roots"],
      failedPillars: [],
    });

    // 2/3 with production right -> Hard (2), both pillars passed
    expect(
      evaluateParadigmSrsTurn(8, [
        q("recognition", true),
        q("recognition", false),
        q("production", true),
      ])
    ).toEqual({
      isCardCorrect: true,
      rating: 2,
      passedPillars: ["vocabulary", "grammar_roots"],
      failedPillars: [],
    });

    // 2/3 with ONLY production wrong -> Hard (2), grammar_roots NOT passed and marked failed
    expect(
      evaluateParadigmSrsTurn(8, [
        q("recognition", true),
        q("recognition", true),
        q("production", false),
      ])
    ).toEqual({
      isCardCorrect: true,
      rating: 2,
      passedPillars: ["vocabulary"],
      failedPillars: ["grammar_roots"],
    });

    // 1/3 -> Again (1)
    expect(
      evaluateParadigmSrsTurn(8, [
        q("recognition", true),
        q("recognition", false),
        q("production", false),
      ])
    ).toEqual({
      isCardCorrect: false,
      rating: 1,
      passedPillars: [],
      failedPillars: ["grammar_roots"],
    });
  });
});
