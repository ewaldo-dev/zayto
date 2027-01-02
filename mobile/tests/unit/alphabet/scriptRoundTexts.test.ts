import { SCRIPT_ROUNDS } from "../../../src/features/alphabet/engine/scriptRounds";
import {
  describeKnownSigns,
  describeRound,
} from "../../../src/features/alphabet/engine/scriptRoundTexts";
import {
  resolveScriptPhaseSummary,
  SCRIPT_LESSONS,
} from "../../../src/features/alphabet/engine/scriptCurriculum";

const DONE = { status: "completed" as const, bestScore: 90 };

function phaseAfter(count: number) {
  const passed = SCRIPT_ROUNDS.slice(0, count);
  const finished = SCRIPT_LESSONS.filter(({ id }) =>
    SCRIPT_ROUNDS.every((r, idx) => r.lessonId !== id || idx < count)
  );
  return resolveScriptPhaseSummary(
    Object.fromEntries(finished.map(({ id }) => [id, DONE])),
    false,
    null,
    Object.fromEntries(passed.map(({ key }) => [key, DONE]))
  );
}

const knownAfter = (count: number) =>
  describeKnownSigns(SCRIPT_ROUNDS[count - 1], phaseAfter(count));

test.each([
  [0, "3 nieuwe letters", "Leer 3 nieuwe letters"],
  [1, "2 nieuwe letters", "Leer 2 nieuwe letters"],
  [9, "Letters verbinden", "Leer letters verbinden"],
  [11, "3 extra tekens", "Leer 3 extra tekens"],
  [14, "3 nieuwe klinkers", "Leer 3 nieuwe klinkers"],
])("round %i is called %s", (index, titleNl, taskNl) => {
  expect(describeRound(SCRIPT_ROUNDS[index])).toMatchObject({ titleNl, taskNl });
});

test.each([
  [1, "Je kent nu 3 letters", "Nog 19 letters te gaan"],
  [9, "Je kent nu alle 22 letters", null],
  [10, "Je kunt deze letters verbinden", null],
  [12, "Je kent 3 van de 9 extra tekens", "Nog 6 tekens te gaan"],
  [14, "Je kent nu alle 9 extra tekens", null],
  [15, "Je kent nu 3 klinkers", "Nog 4 klinkers te gaan"],
  [17, "Je kent nu alle 7 klinkers", null],
])("after round %i: %s", (count, titleNl, remainingNl) => {
  expect(knownAfter(count)).toEqual({ titleNl, remainingNl });
});
