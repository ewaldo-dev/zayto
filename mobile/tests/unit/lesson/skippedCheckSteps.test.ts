import type { SkippedWordCandidate } from "../../../src/core/db/repositories";
import type { WordRow } from "../../../src/db/schema";
import { LessonStep } from "../../../src/engine/lessonSession";
import {
  buildCheckExplanationStep,
  buildSkippedCheckStep,
  insertSkippedCheckSteps,
} from "../../../src/features/lesson/model/skippedCheckSteps";

const word = (id: string): WordRow =>
  ({ id, suraytLat: id, suraytSerto: "ܐ", translationNl: `nl ${id}` }) as WordRow;

const candidate = (id: string): SkippedWordCandidate => ({
  wordId: id,
  lessonId: "l2",
  lessonOrder: 2,
  priorityTier: 2,
  word: word(id),
});

const optionIds = (step: LessonStep) => step.options.map((option) => option.wordId);

describe("buildSkippedCheckStep", () => {
  test("asks the meaning with distractors from the word's own chapter", () => {
    const chapter = ["a", "b", "c", "d"].map(word);
    const step = buildSkippedCheckStep(candidate("a"), chapter, [word("z")]);

    expect(step).toMatchObject({
      type: "surayt_to_nl",
      skillPillar: "vocabulary",
      check: { lessonId: "l2" },
    });
    expect(optionIds(step).sort()).toEqual(["a", "b", "c", "d"]);
  });

  test("fills up from the rest of the phase when the chapter is too small", () => {
    const step = buildSkippedCheckStep(
      candidate("a"),
      [word("a"), word("b")],
      ["c", "d"].map(word)
    );
    expect(optionIds(step).sort()).toEqual(["a", "b", "c", "d"]);
    expect(step.optionPool?.map((w) => w.id)).toEqual(["a", "b", "c", "d"]);
  });

  test("does not evaluate a lazy phase-word fallback when the chapter already has 4 options", () => {
    const chapter = ["a", "b", "c", "d"].map(word);
    const getPhaseWords = jest.fn(() => [word("z")]);
    const step = buildSkippedCheckStep(candidate("a"), chapter, getPhaseWords);

    expect(optionIds(step).sort()).toEqual(["a", "b", "c", "d"]);
    expect(getPhaseWords).not.toHaveBeenCalled();
  });
});

describe("insertSkippedCheckSteps", () => {
  const quiz = (id: string, type = "nl_to_surayt_type"): LessonStep =>
    ({ stepKey: id, type, word: word(id), options: [] }) as unknown as LessonStep;
  const checks = ["x", "y"].map((id) => buildSkippedCheckStep(candidate(id), [], []));
  const keys = (steps: LessonStep[]) => steps.map((step) => step.stepKey);

  test("spreads them through the mixed block after the new words, never last", () => {
    const steps = [
      quiz("i1", "intro"),
      quiz("q1", "surayt_to_nl"),
      quiz("c1"),
      quiz("c2"),
      quiz("c3"),
    ];
    expect(keys(insertSkippedCheckSteps(steps, checks))).toEqual([
      "i1",
      "q1",
      "c1",
      "check_x",
      "c2",
      "check_y",
      "c3",
    ]);
  });

  test("stays off the end when the block holds one step", () => {
    const result = insertSkippedCheckSteps([quiz("c1")], checks);
    expect(keys(result)).toEqual(["check_x", "check_y", "c1"]);
  });

  test("leaves a round without checks as it was", () => {
    const steps = [quiz("c1")];
    expect(insertSkippedCheckSteps(steps, [])).toEqual(steps);
  });
});

describe("buildCheckExplanationStep", () => {
  test("explains the word without counting as a step of the round", () => {
    const step = buildSkippedCheckStep(candidate("a"), [], []);
    expect(buildCheckExplanationStep(step)).toMatchObject({
      type: "intro",
      options: [],
      isExplanation: true,
      word: { id: "a" },
    });
  });
});
