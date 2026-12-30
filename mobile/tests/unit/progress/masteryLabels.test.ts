import {
  getMasteryLabelNl,
  MASTERY_INFO_FOOTER_NL,
  MASTERY_STEPS,
} from "../../../src/core/progress/masteryLabels";
import { getSrsItemPolicy, MASTERY_STABILITY_DAYS } from "../../../src/engine/srsItemPolicy";

function explanationOf(labelNl: string): string {
  return MASTERY_STEPS.find((step) => step.labelNl === labelNl)?.explanationNl ?? "";
}

describe("mastery labels", () => {
  test("names every status once, from new to mastered", () => {
    expect(MASTERY_STEPS.map((step) => [step.status, step.labelNl])).toEqual([
      ["new", "Nieuw"],
      ["learning", "Aan het oefenen"],
      ["review", "In opbouw"],
      ["almost_mastered", "Bijna beheerst"],
      ["mastered", "Beheerst"],
    ]);
    expect(getMasteryLabelNl("almost_mastered")).toBe("Bijna beheerst");
  });

  test("explains mastery with the numbers of the word policy", () => {
    const explanation = explanationOf("Beheerst");
    expect(explanation).toContain(`minstens ${MASTERY_STABILITY_DAYS / 7} weken`);
    expect(explanation).toContain(`in ${getSrsItemPolicy("word").requiredPillars} vaardigheden`);
  });

  test("explains the lower bar for letters, variants and vowels with their own policy", () => {
    const base = getSrsItemPolicy("letter", "base_letter").requiredPillars;
    const variant = getSrsItemPolicy("letter", "variant").requiredPillars;
    expect(getSrsItemPolicy("vowel").requiredPillars).toBe(variant);
    expect(getSrsItemPolicy("letter", "vowel").requiredPillars).toBe(variant);
    expect(MASTERY_INFO_FOOTER_NL).toContain(
      `Voor letters gelden ${base} vaardigheden, voor varianten en klinkers ${variant}.`
    );
  });

  test("stays free of loss wording and forbidden characters", () => {
    const copy = [...MASTERY_STEPS.map((step) => step.explanationNl), MASTERY_INFO_FOOTER_NL];
    for (const text of copy) {
      expect(text).not.toMatch(/verloren|gebroken|streak|[\u00B7\u2014]/i);
    }
  });
});
