import {
  describePracticeSuggestion,
  PracticeSupply,
  resolvePracticeSuggestion,
} from "../../../src/features/dashboard/model/practiceSuggestionModel";

const supply = (overrides: Partial<PracticeSupply> = {}): PracticeSupply => ({
  missedWordIds: ["w_1", "w_2", "w_3"],
  reviewCount: 12,
  reviewLoad: 1.2,
  ...overrides,
});
const kindFor = (action: object | null, overrides?: Partial<PracticeSupply>) =>
  resolvePracticeSuggestion(action as never, supply(overrides))?.kind ?? null;

describe("what weighs most", () => {
  const lesson = { kind: "lesson" };

  test("three fresh mistakes go before a round that is still 90% known", () => {
    expect(resolvePracticeSuggestion(lesson as never, supply())).toEqual({
      kind: "missed",
      wordIds: ["w_1", "w_2", "w_3"],
    });
  });

  test("a round that is half forgotten goes before three mistakes", () => {
    expect(resolvePracticeSuggestion(lesson as never, supply({ reviewLoad: 6 }))).toEqual({
      kind: "review",
      cardCount: 12,
    });
  });

  test("a tie goes to the mistakes", () => {
    expect(kindFor(lesson, { reviewLoad: 3 })).toBe("missed");
  });

  test("the other one shows when there is only one, and nothing when there is none", () => {
    expect(kindFor(lesson, { missedWordIds: [], reviewLoad: 0.01 })).toBe("review");
    expect(kindFor(lesson, { reviewCount: 0, reviewLoad: 0 })).toBe("missed");
    expect(kindFor(lesson, { missedWordIds: [], reviewCount: 0, reviewLoad: 0 })).toBeNull();
  });
});

describe("what fits beside the main card", () => {
  test.each([
    [{ kind: "lesson" }, "missed", "review"],
    [{ kind: "chapter_exam" }, "missed", "review"],
    [{ kind: "phase_exam", needsRemediation: false }, "missed", "review"],
    [{ kind: "expired_exam" }, "missed", "review"],
    [null, "missed", "review"],
    [{ kind: "script_lesson" }, "review", "review"],
    [{ kind: "script_phase_exam", needsRemediation: false }, "review", "review"],
    [{ kind: "script_phase_exam", needsRemediation: true }, "review", "review"],
    [{ kind: "phase_exam", needsRemediation: true }, "review", "review"],
    [{ kind: "remediate_exam" }, "review", "review"],
    [{ kind: "completed" }, "missed", "missed"],
    [{ kind: "resume_exam" }, null, null],
  ])("%j", (action, whenMistakesWeighMore, whenReviewWeighsMore) => {
    expect(kindFor(action)).toBe(whenMistakesWeighMore);
    expect(kindFor(action, { reviewLoad: 6 })).toBe(whenReviewWeighsMore);
  });

  test("a finished course without mistakes shows nothing: its card already opens the reviews", () => {
    expect(kindFor({ kind: "completed" }, { missedWordIds: [] })).toBeNull();
  });
});

describe("copy", () => {
  const missed = (count: number) =>
    describePracticeSuggestion({
      kind: "missed",
      wordIds: Array.from({ length: count }, (_, i) => `w_${i}`),
    });

  test("mistakes, singular and plural", () => {
    expect(missed(1)).toEqual({
      titleNl: "Oefen 1 gemist woord",
      detailNl: "Van vandaag, ± 1 min",
      accessibilityLabelNl: "Oefen 1 gemist woord. Van vandaag, ongeveer 1 minuut",
    });
    expect(missed(10)).toEqual({
      titleNl: "Oefen 10 gemiste woorden",
      detailNl: "Van vandaag, ± 3 min",
      accessibilityLabelNl: "Oefen 10 gemiste woorden. Van vandaag, ongeveer 3 minuten",
    });
  });

  test("planned reviews, singular and plural", () => {
    expect(describePracticeSuggestion({ kind: "review", cardCount: 1 }).titleNl).toBe(
      "Herhaal 1 kaart"
    );
    expect(describePracticeSuggestion({ kind: "review", cardCount: 12 })).toEqual({
      titleNl: "Herhaal 12 kaarten",
      detailNl: "Staat klaar, ± 3 min",
      accessibilityLabelNl: "Herhaal 12 kaarten. Staat klaar, ongeveer 3 minuten",
    });
  });
});
