import type { LessonWithProgress } from "../../../src/core/db/repositories";
import { resolveLearningProgress } from "../../../src/engine/learningProgress";
import {
  buildEarlyStartOutcomesNl,
  buildPhaseExamResultNoteNl,
  resolveExamEntryState,
} from "../../../src/features/exam/model/examEntryModel";
import { makeCourse16, makeExamResult } from "../engine/learningProgressFixtures";

const PASSED: Partial<LessonWithProgress> = { learnedWords: 10, totalWords: 10, examPassed: true };
const FORBIDDEN_UI_CHARS = /[\u00B7\u2014]/;

function makeProgress(overrides: Record<number, Partial<LessonWithProgress>>, passedPhases = 0) {
  const results = Object.fromEntries(
    Array.from({ length: passedPhases }, (_, idx) => {
      const key = `phase_${idx + 1}`;
      return [key, makeExamResult(key)] as const;
    })
  );
  return resolveLearningProgress(makeCourse16(overrides), results, [], 0);
}

describe("resolveExamEntryState", () => {
  const early = makeProgress({ 1: PASSED }).phases[0];
  const base = { phase: early, hasRestorableSession: false, needsRemediation: false };

  test("only an early phase exam without open business shows the start screen", () => {
    expect(resolveExamEntryState(base)).toBe("early_start");
    expect(resolveExamEntryState({ ...base, hasRestorableSession: true })).toBe("exam");
    expect(resolveExamEntryState({ ...base, needsRemediation: true })).toBe("exam");
    expect(resolveExamEntryState({ ...base, phase: null })).toBe("exam");
  });

  test("a locked, ready, or passed phase exam goes straight to the exam screen", () => {
    const ready = makeProgress({ 1: PASSED, 2: PASSED, 3: PASSED, 4: PASSED }).phases[0];
    const locked = makeProgress({}).phases[1];
    const passed = makeProgress({}, 1).phases[0];
    for (const phase of [ready, locked, passed]) {
      expect(resolveExamEntryState({ ...base, phase })).toBe("exam");
    }
  });
});

describe("phase exam copy", () => {
  test("names duration, gain and what stays the same", () => {
    const progress = makeProgress({ 1: PASSED });
    expect(buildEarlyStartOutcomesNl(progress.phases[0], false)).toEqual([
      "20 vragen in 7 minuten",
      "Gehaald: Fase 3 gaat open en 3 hoofdstukken worden overgeslagen",
      "Niet gehaald: je lessen en woorden blijven zoals ze zijn",
    ]);
    const oneLeft = makeProgress({ 1: PASSED, 2: PASSED, 3: PASSED }).phases[0];
    expect(buildEarlyStartOutcomesNl(oneLeft, false)[1]).toBe(
      "Gehaald: Fase 3 gaat open en 1 hoofdstuk wordt overgeslagen"
    );
    expect(buildEarlyStartOutcomesNl(progress.phases[3], true)[1]).toBe(
      "Gehaald: je rondt de cursus af"
    );
  });

  test.each([
    [3, "Fase 3 is open. 3 hoofdstukken overgeslagen, je vindt ze terug in het leerpad."],
    [1, "Fase 3 is open. 1 hoofdstuk overgeslagen, je vindt het terug in het leerpad."],
    [0, "Fase 3 is open."],
  ])("the result after passing with %i skipped chapters", (skipped, expected) => {
    const overrides = Object.fromEntries(
      Array.from({ length: 4 - skipped }, (_, idx) => [idx + 1, PASSED])
    );
    const note = buildPhaseExamResultNoteNl(true, makeProgress(overrides, 1).phases[0], false);
    expect(note).toBe(expected);
    expect(note).not.toMatch(FORBIDDEN_UI_CHARS);
  });

  test("the result of the last phase and of a failed exam", () => {
    const phase = makeProgress({}, 4).phases[3];
    expect(buildPhaseExamResultNoteNl(true, phase, true)).toBe(
      `De cursus is afgerond. ${phase.totalChapters} hoofdstukken overgeslagen, je vindt ze terug in het leerpad.`
    );
    expect(buildPhaseExamResultNoteNl(false, null, false)).toBe(
      "Je lessen en woorden zijn niet veranderd."
    );
  });
});
