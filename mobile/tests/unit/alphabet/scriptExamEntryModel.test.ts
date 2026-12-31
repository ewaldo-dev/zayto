import type { ExamResultRow } from "../../../src/core/db/repositories";
import {
  resolveScriptPhaseSummary,
  SCRIPT_LESSONS,
} from "../../../src/features/alphabet/engine/scriptCurriculum";
import {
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
    expect(buildScriptEarlyOutcomesNl(makeSummary(doneCount))).toEqual([
      "24 vragen in 6 minuten",
      passedLine,
      "Niet gehaald: wat je al kunt, wordt afgevinkt",
    ]);
  });

  test("a repeat names the best score of a passed exam", () => {
    const summary = makeSummary(0, { isSkipped: true, result: { passed: true, bestScore: 92 } });
    expect(buildScriptRepeatCopyNl(summary)).toEqual({
      introNl: "Je hebt Fasetoets 1 al gehaald. Je kunt hem opnieuw doen om te oefenen.",
      outcomesNl: [
        "20 vragen in 5 minuten",
        "Je beste score is 92%",
        "Niet gehaald: Deel 2 blijft open en je fouten komen terug in de herhaling",
      ],
    });
  });

  test.each([
    ["no result at all", makeSummary(0, { isSkipped: true })],
    ["only a failed result", makeSummary(0, { isSkipped: true, result: { bestScore: 30 } })],
  ])("a repeat of old skipped progress with %s shows no score", (_label, summary) => {
    const copy = buildScriptRepeatCopyNl(summary);
    expect(copy.outcomesNl[1]).toBe("Deel 2 is al open");
    expect(JSON.stringify(copy)).not.toMatch(/score|null|undefined|30%/);
  });

  const failed = {
    mode: "placement" as const,
    passed: false,
    isRepeat: false,
    hasCredit: false,
    areAllLessonsDone: false,
  };

  test("a failed early exam says what was ticked off and what comes next", () => {
    expect(buildScriptExamResultCopyNl({ ...failed, hasCredit: true }).subtitleNl).toBe(
      "Wat je al kunt, is afgevinkt. Doe de rest in Deel 1."
    );
    expect(
      buildScriptExamResultCopyNl({ ...failed, hasCredit: true, areAllLessonsDone: true })
        .subtitleNl
    ).toBe("Alle schriftlessen zijn afgevinkt. Haal Fasetoets 1 om Deel 2 te openen.");
    expect(buildScriptExamResultCopyNl(failed).subtitleNl).toContain("67% op elke pijler");
    expect(buildScriptExamResultCopyNl({ ...failed, mode: "phase" }).subtitleNl).toContain(
      "60% op elke pijler"
    );
  });

  test("a failed repeat keeps Part 2 open and names the review", () => {
    expect(buildScriptExamResultCopyNl({ ...failed, mode: "phase", isRepeat: true })).toEqual({
      titleNl: "Deze keer niet gehaald",
      subtitleNl: "Deel 2 blijft open. Je fouten komen terug in de herhaling.",
    });
  });
});
