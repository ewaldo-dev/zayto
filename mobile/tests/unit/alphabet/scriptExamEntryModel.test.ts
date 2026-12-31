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
      "24 vragen in 6 minuten, 16 goed nodig en genoeg per onderdeel",
      passedLine,
      "Niet gehaald: wat je al kunt, wordt afgevinkt",
    ]);
  });

  test("a repeat names the best score of a passed exam", () => {
    const summary = makeSummary(0, { isSkipped: true, result: { passed: true, bestScore: 92 } });
    expect(buildScriptRepeatCopyNl(summary, "normal")).toEqual({
      introNl: "Je hebt Fasetoets 1 al gehaald. Je kunt hem opnieuw doen om te oefenen.",
      outcomesNl: [
        "20 vragen in 5 minuten, 15 goed nodig en genoeg per onderdeel",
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

  const failedEarly = {
    mode: "placement" as const,
    passed: false,
    isRepeat: false,
    isAborted: false,
    lessonsDoneBefore: 0,
    lessonsTotal: 6,
    isTotalEnough: false,
    hasCredit: false,
    areAllLessonsDone: false,
  };
  const failedShort = { ...failedEarly, mode: "phase" as const, lessonsDoneBefore: 6 };

  test.each([
    [
      "nothing ticked off",
      failedEarly,
      "Je begint bij Deel 1: Het schrift, omdat je nog niet genoeg vragen goed had.",
    ],
    [
      "total too low with lessons ticked off (lenient 4-4-3-3 = 14 of 24)",
      { ...failedEarly, hasCredit: true },
      "Je begint bij Deel 1: Het schrift, omdat je nog niet genoeg vragen goed had. Wat je al kunt, is afgevinkt.",
    ],
    [
      "only a section too low, nothing ticked off",
      { ...failedEarly, isTotalEnough: true },
      "Je begint bij Deel 1: Het schrift, omdat nog niet elk onderdeel goed genoeg ging.",
    ],
    [
      "only a section too low with lessons ticked off",
      { ...failedEarly, isTotalEnough: true, hasCredit: true },
      "Je begint bij Deel 1: Het schrift, omdat nog niet elk onderdeel goed genoeg ging. Wat je al kunt, is afgevinkt.",
    ],
    [
      "lessons done before",
      { ...failedEarly, lessonsDoneBefore: 2 },
      "Je gaat verder in Deel 1: Het schrift, omdat je nog niet genoeg vragen goed had.",
    ],
    ["stopped early", { ...failedEarly, isAborted: true }, "Je begint bij Deel 1: Het schrift."],
    [
      "stopped early with lessons ticked off",
      { ...failedEarly, isAborted: true, hasCredit: true },
      "Je begint bij Deel 1: Het schrift. Wat je al kunt, is afgevinkt.",
    ],
    [
      "every lesson ticked off",
      { ...failedEarly, hasCredit: true, areAllLessonsDone: true },
      "Alle schriftlessen zijn afgevinkt. Haal Fasetoets 1 om Deel 2 te openen.",
    ],
    [
      "failed after all lessons",
      failedShort,
      "Oefen eerst je fouten. Daarna kun je de toets opnieuw doen.",
    ],
  ])("failed, %s: names the starting point without the pass mark", (_label, input, subtitleNl) => {
    expect(buildScriptExamResultCopyNl(input)).toEqual({
      titleNl: "Fasetoets 1 nog niet gehaald",
      subtitleNl,
    });
  });

  test("a failed repeat keeps Part 2 open and names the review", () => {
    expect(buildScriptExamResultCopyNl({ ...failedShort, isRepeat: true })).toEqual({
      titleNl: "Deze keer niet gehaald",
      subtitleNl: "Deel 2 blijft open. Je fouten komen terug in de herhaling.",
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
