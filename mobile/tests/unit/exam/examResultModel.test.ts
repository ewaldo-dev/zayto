import {
  buildExamFailReasonNl,
  buildExamScoreRows,
  buildExamTotalRow,
  type ExamScoreInput,
} from "../../../src/features/exam/model/examResultModel";
import { SCRIPT_PILLAR_LABELS_NL } from "../../../src/features/alphabet/engine/scriptExamEngine";

type Pillar = [label: string, correct: number, total: number];

function makeScore(...pillars: Pillar[]): ExamScoreInput {
  const totalCorrect = pillars.reduce((sum, [, correct]) => sum + correct, 0);
  const totalQuestions = pillars.reduce((sum, [, , total]) => sum + total, 0);
  return {
    totalCorrect,
    totalQuestions,
    totalPct: Math.round((totalCorrect / totalQuestions) * 100),
    passed: false,
    pillarScores: pillars.map(([label, correct, total]) => ({
      pillar: label,
      label,
      correct,
      total,
      pct: total > 0 ? Math.round((correct / total) * 100) : 100,
    })),
  };
}

const chapter = (reading: number, listening: number, production: number) =>
  makeScore(["Serto lezen", reading, 3], ["Luisteren", listening, 3], ["Productie", production, 6]);

describe("buildExamFailReasonNl", () => {
  test.each([
    ["the total", chapter(2, 2, 4), "Je had 8 van de 12 goed. Je hebt er 9 nodig."],
    [
      "one section",
      chapter(3, 1, 5),
      "Je totaal is goed, maar bij luisteren had je 1 van de 3 goed. Je hebt er 2 nodig.",
    ],
    [
      "the total and one section",
      chapter(3, 1, 3),
      "Je had 7 van de 12 goed. Je hebt er 9 nodig, en bij luisteren minstens 2 van de 3.",
    ],
    [
      "the total and more sections",
      chapter(1, 1, 3),
      "Je had 5 van de 12 goed. Je hebt er 9 nodig, en bij elk onderdeel minstens de helft.",
    ],
  ])("names %s", (_label, score, expected) => {
    expect(buildExamFailReasonNl(score, "normal", false)).toBe(expected);
  });

  test("counts the sections when more than one is too low with a sufficient total", () => {
    const score = makeScore(["Serto lezen", 1, 4], ["Luisteren", 2, 6], ["Productie", 10, 10]);
    expect(buildExamFailReasonNl(score, "lenient", false)).toBe(
      "Je totaal is goed, maar bij 2 onderdelen had je minder dan de helft goed."
    );
  });

  test.each([
    ["Serto lezen", "Serto lezen"],
    ["Luisteren", "luisteren"],
    ["Productie", "productie"],
    [SCRIPT_PILLAR_LABELS_NL.base_letters, "basisletters"],
    [SCRIPT_PILLAR_LABELS_NL.joining_forms, "verbindingsvormen"],
    [SCRIPT_PILLAR_LABELS_NL.variants, "klankvarianten"],
    [SCRIPT_PILLAR_LABELS_NL.vowels, "klinkers en lezen"],
  ])("writes %s inside a sentence as %s", (label, expected) => {
    const reason = buildExamFailReasonNl(makeScore([label, 2, 6], ["X", 18, 18]), "normal", false);
    expect(reason).toContain(`maar bij ${expected} had je 2 van de 6 goed`);
  });

  test("never blames a section without questions", () => {
    const score = makeScore(["Serto lezen", 0, 0], ["Luisteren", 1, 6], ["Productie", 6, 6]);
    expect(buildExamFailReasonNl(score, "normal", false)).toBe(
      "Je had 7 van de 12 goed. Je hebt er 9 nodig, en bij luisteren minstens 3 van de 6."
    );
  });

  test("a passed or stopped exam has no reason", () => {
    expect(buildExamFailReasonNl({ ...chapter(3, 3, 6), passed: true }, "normal", false)).toBe(
      undefined
    );
    expect(buildExamFailReasonNl(chapter(1, 0, 0), "normal", true)).toBeUndefined();
  });
});

describe("score card rows", () => {
  test("a sufficient total is green although a section failed the exam", () => {
    expect(buildExamTotalRow(chapter(3, 1, 5), "normal", false)).toEqual({
      correct: 9,
      total: 12,
      state: "passed",
      noteNl: "75% goed, nodig op normaal: 9",
    });
    expect(buildExamTotalRow(chapter(2, 2, 4), "normal", false).state).toBe("failed");
  });

  test("a passed exam names its level without a requirement", () => {
    const score = { ...chapter(3, 3, 3), passed: true };
    expect(buildExamTotalRow(score, "normal", false).noteNl).toBe("75% goed, gehaald op normaal");
  });

  test("a stopped exam never gets a green total", () => {
    expect(buildExamTotalRow(chapter(3, 3, 3), "normal", true).state).toBe("neutral");
    expect(buildExamTotalRow(chapter(1, 0, 0), "normal", true).state).toBe("failed");
  });

  test("only a low section says what it needs", () => {
    const score = makeScore(["Serto lezen", 0, 0], ["Luisteren", 1, 3], ["Productie", 3, 6]);
    const rows = buildExamScoreRows(score.pillarScores);
    expect(rows.map(({ state, noteNl }) => [state, noteNl])).toEqual([
      ["neutral", undefined],
      ["failed", "Nodig: 2"],
      ["passed", undefined],
    ]);
    expect(rows.map((row) => row.accessibilityLabelNl)).toEqual([
      "Serto lezen: Niet getoetst",
      "Luisteren: 1 van de 3 goed, 2 nodig, niet gehaald",
      "Productie: 3 van de 6 goed, gehaald",
    ]);
  });
});
