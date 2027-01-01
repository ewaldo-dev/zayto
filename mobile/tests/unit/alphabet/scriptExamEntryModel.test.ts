import type { ExamResultRow } from "../../../src/core/db/repositories";
import {
  resolveScriptPhaseSummary,
  SCRIPT_LESSONS,
} from "../../../src/features/alphabet/engine/scriptCurriculum";
import {
  SCRIPT_PILLAR_LABELS_NL,
  SCRIPT_PILLAR_LESSON_IDS,
  type ScriptExamPillar,
} from "../../../src/features/alphabet/engine/scriptExamEngine";
import {
  buildEarlyFailScoreRows,
  buildScriptEarlyOutcomesNl,
  buildScriptExamResultCopyNl,
  buildScriptRepeatCopyNl,
  resolveScriptExamEntry,
} from "../../../src/features/alphabet/model/scriptExamEntryModel";

function makeSummary(
  doneCount: number,
  options: { isSkipped?: boolean; result?: Partial<ExamResultRow> } = {}
) {
  const progress = Object.fromEntries(
    SCRIPT_LESSONS.slice(0, doneCount).map((lesson) => [
      lesson.id,
      { status: "completed" as const, bestScore: 90 },
    ])
  );
  const result: ExamResultRow | null = options.result
    ? {
        examKey: "phase_script",
        examType: "script_phase",
        passed: false,
        bestScore: 50,
        attempts: 1,
        needsRemediation: false,
        remediationWordIds: [],
        passedAt: null,
        passedLevel: null,
        ...options.result,
      }
    : null;
  return resolveScriptPhaseSummary(progress, options.isSkipped ?? false, result);
}

const EARLY = { screen: "early_start", mode: "placement" };
const EXAM = { screen: "exam", mode: "phase" };
const REPEAT = { screen: "repeat_start", mode: "phase" };

describe("resolveScriptExamEntry", () => {
  test.each([
    ["no lessons done", makeSummary(0), false, EARLY],
    ["half of the lessons done", makeSummary(3), false, EARLY],
    ["all lessons done", makeSummary(6), false, EXAM],
    ["a stored session wins from the lesson progress", makeSummary(2), true, EXAM],
    ["a stored session wins from a passed exam", makeSummary(6, { isSkipped: true }), true, EXAM],
    ["an open remediation", makeSummary(6, { result: { needsRemediation: true } }), false, EXAM],
    ["passed with all lessons", makeSummary(6, { result: { passed: true } }), false, REPEAT],
    ["passed without lessons", makeSummary(0, { result: { passed: true } }), false, REPEAT],
    ["skipped before results existed", makeSummary(0, { isSkipped: true }), false, REPEAT],
    [
      "skipped with a remediation left open by an older version",
      makeSummary(0, { isSkipped: true, result: { needsRemediation: true } }),
      false,
      REPEAT,
    ],
  ])("%s", (_label, summary, hasRestorableSession, expected) => {
    expect(resolveScriptExamEntry(summary, hasRestorableSession)).toEqual(expected);
  });
});

describe("script exam copy", () => {
  test.each([
    [0, "Gehaald: Deel 2 gaat open en je slaat het schrift over"],
    [3, "Gehaald: Deel 2 gaat open en je slaat de overige 3 schriftlessen over"],
    [5, "Gehaald: Deel 2 gaat open en je slaat de laatste schriftles over"],
  ])("the early start with %i lessons done names what is skipped", (doneCount, passedLine) => {
    expect(buildScriptEarlyOutcomesNl(makeSummary(doneCount), "lenient")).toEqual([
      "24 vragen in 6 minuten. Je hebt 16 goede antwoorden nodig, en minstens de helft per onderdeel.",
      passedLine,
      "Niet gehaald: wat je al kunt, wordt afgevinkt",
    ]);
  });

  test("a repeat names the best score of a passed exam", () => {
    const summary = makeSummary(0, { isSkipped: true, result: { passed: true, bestScore: 92 } });
    expect(buildScriptRepeatCopyNl(summary, "normal")).toEqual({
      introNl: "Je hebt Fasetoets 1 al gehaald. Je kunt hem opnieuw doen om te oefenen.",
      outcomesNl: [
        "20 vragen in 5 minuten. Je hebt 15 goede antwoorden nodig, en minstens de helft per onderdeel.",
        "Je beste score is 92%",
        "Niet gehaald: Deel 2 blijft open en je fouten komen terug in de herhaling",
      ],
    });
  });

  test("a repeat names the level when it is known", () => {
    const result = { passed: true, bestScore: 92, passedLevel: "strict" as const };
    const copy = buildScriptRepeatCopyNl(makeSummary(6, { result }), "normal");
    expect(copy.outcomesNl[1]).toBe("Gehaald op streng, beste score 92%");
  });

  test.each([
    ["no result at all", makeSummary(0, { isSkipped: true })],
    ["only a failed result", makeSummary(0, { isSkipped: true, result: { bestScore: 30 } })],
  ])("a repeat of old skipped progress with %s shows no score", (_label, summary) => {
    const copy = buildScriptRepeatCopyNl(summary, "normal");
    expect(copy.outcomesNl[1]).toBe("Deel 2 is al open");
    expect(JSON.stringify(copy)).not.toMatch(/score|null|undefined|30%/);
  });

  const REASON = "Je had 14 van de 24 goed. Je hebt er 18 nodig.";
  const failedEarly = {
    mode: "placement" as const,
    passed: false,
    isRepeat: false,
    reasonNl: REASON as string | undefined,
    lessonsDoneBefore: 0,
    lessonsTotal: 6,
    hasTickedSection: false,
    areAllLessonsDone: false,
  };
  const failedShort = { ...failedEarly, mode: "phase" as const, lessonsDoneBefore: 6 };
  const stopped = { reasonNl: undefined };

  test.each([
    ["early without a tick on the card", failedEarly, REASON],
    [
      "early with a tick on the card",
      { ...failedEarly, hasTickedSection: true },
      `${REASON} Onderdelen met een vinkje zijn afgerond.`,
    ],
    [
      "early with every lesson ticked off",
      { ...failedEarly, hasTickedSection: true, areAllLessonsDone: true },
      `${REASON} Alle schriftlessen zijn afgevinkt.`,
    ],
    ["after all lessons", failedShort, REASON],
    ["early, stopped", { ...failedEarly, ...stopped }, "Je begint bij Deel 1: Het schrift."],
    [
      "early, stopped with lessons done before",
      { ...failedEarly, ...stopped, lessonsDoneBefore: 2, hasTickedSection: true },
      "Je gaat verder in Deel 1: Het schrift.",
    ],
    [
      "after all lessons, stopped",
      { ...failedShort, ...stopped },
      "Oefen eerst je fouten. Daarna kun je de toets opnieuw doen.",
    ],
  ])("failed %s", (_label, input, subtitleNl) => {
    expect(buildScriptExamResultCopyNl(input)).toEqual({
      titleNl: "Fasetoets 1 nog niet gehaald",
      subtitleNl,
    });
  });

  test.each([
    [REASON, `${REASON} Deel 2 blijft open.`],
    [undefined, "Deel 2 blijft open. Je fouten komen terug in de herhaling."],
  ])("a failed repeat keeps Part 2 open (%s)", (reasonNl, subtitleNl) => {
    expect(buildScriptExamResultCopyNl({ ...failedShort, reasonNl, isRepeat: true })).toEqual({
      titleNl: "Deze keer niet gehaald",
      subtitleNl,
    });
  });

  test.each([
    ["without lessons", { lessonsDoneBefore: 0 }, "Je kunt al Serto lezen."],
    ["halfway", { lessonsDoneBefore: 3 }, "Je kunt al Serto lezen."],
    ["after all lessons", { lessonsDoneBefore: 6 }, "Je kunt nu Serto lezen."],
    ["again", { isRepeat: true }, "Je hebt Fasetoets 1 opnieuw gehaald."],
  ])("passed %s", (_label, overrides, subtitleNl) => {
    expect(buildScriptExamResultCopyNl({ ...failedEarly, passed: true, ...overrides })).toEqual({
      titleNl: "Fasetoets 1 gehaald",
      subtitleNl,
    });
  });
});

describe("buildEarlyFailScoreRows", () => {
  const PILLARS: ScriptExamPillar[] = ["base_letters", "joining_forms", "variants", "vowels"];
  const toScores = (correct: number[]) =>
    PILLARS.map((pillar, idx) => ({
      pillar,
      label: SCRIPT_PILLAR_LABELS_NL[pillar],
      correct: correct[idx],
      total: 6,
      pct: Math.round((correct[idx] / 6) * 100),
      passed: correct[idx] >= 3,
    }));
  const lessonsOf = (...pillars: ScriptExamPillar[]) =>
    pillars.flatMap((pillar): string[] => SCRIPT_PILLAR_LESSON_IDS[pillar]);
  const TICKED = ["passed", undefined];
  const OPEN = ["neutral", "Afvinken vanaf 5 van de 6 goed"];
  const LOW = ["failed", "Nodig: 3"];

  test.each([
    [
      "6-6-3-2",
      [6, 6, 3, 2],
      lessonsOf("base_letters", "joining_forms"),
      [TICKED, TICKED, OPEN, LOW],
    ],
    ["3-3-3-3 without earlier lessons", [3, 3, 3, 3], [], [OPEN, OPEN, OPEN, OPEN]],
    ["lessons done before", [6, 3, 3, 2], lessonsOf(...PILLARS), [TICKED, TICKED, TICKED, LOW]],
    [
      "only a part of the letter lessons done before",
      [3, 2, 2, 2],
      lessonsOf("base_letters").slice(0, 2),
      [OPEN, LOW, LOW, LOW],
    ],
  ])("%s", (_label, correct, completed, expected) => {
    const rows = buildEarlyFailScoreRows(toScores(correct), completed, false, "normal");
    expect(rows.map(({ state, noteNl }) => [state, noteNl])).toEqual(expected);
  });

  test.each([
    ["lenient", 4],
    ["normal", 5],
    ["strict", 6],
  ] as const)("on %s, the note asks for %i of 6", (level, needed) => {
    const [row] = buildEarlyFailScoreRows(toScores([3, 3, 3, 3]), [], false, level);
    expect(row.noteNl).toBe(`Afvinken vanaf ${needed} van de 6 goed`);
  });

  test("an open section says so to a screen reader", () => {
    const [row] = buildEarlyFailScoreRows(toScores([3, 3, 3, 3]), [], false, "normal");
    expect(row.accessibilityLabelNl).toBe(
      "Basisletters: 3 van de 6 goed, afvinken vanaf 5 van de 6 goed"
    );
  });

  test("a stopped exam ticks nothing off and does not mention it", () => {
    const rows = buildEarlyFailScoreRows(toScores([6, 1, 0, 0]), [], true, "normal");
    expect(rows.map(({ state, noteNl }) => [state, noteNl])).toEqual([
      ["neutral", undefined],
      LOW,
      LOW,
      LOW,
    ]);
    expect(rows[0].accessibilityLabelNl).toBe("Basisletters: 6 van de 6 goed");
  });
});
