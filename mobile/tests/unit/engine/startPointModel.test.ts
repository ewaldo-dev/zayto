import { LEARNING_PATH } from "../../../src/engine/learningPathDefinition";
import {
  adviseStartPhase,
  parseLearningStartPoint,
  type StartAdviceInput,
} from "../../../src/engine/startPointModel";
import { RENEWED_PATH } from "../../helpers/renewedPath";

const words = (phaseId: number, count = 10) =>
  Array.from({ length: count }, (_, i) => `w${phaseId}_${i}`);
const ALL_PHASES = [101, 102, 103, 104, 105];

function advise(knownWordIds: string[], overrides: Partial<StartAdviceInput> = {}) {
  return adviseStartPhase(RENEWED_PATH, {
    wordIdsByPhase: new Map(ALL_PHASES.map((id) => [id, words(id)])),
    previousWordIds: new Set(ALL_PHASES.flatMap((id) => words(id))),
    knownWordIds: new Set(knownWordIds),
    ...overrides,
  });
}

describe("adviseStartPhase", () => {
  it("starts at the first phase of which less than 60% is known", () => {
    expect(advise([])).toBe(101);
    expect(advise(words(101, 5))).toBe(101);
    expect(advise([...words(101), ...words(102, 5), ...words(103)])).toBe(102);
  });

  it("counts exactly 60% as known", () => {
    expect(advise(words(101, 6))).toBe(102);
  });

  it("leaves out the cards that are new on this path", () => {
    const wordIdsByPhase = new Map(ALL_PHASES.map((id) => [id, words(id)]));
    wordIdsByPhase.set(101, [...words(101, 5), "new_1", "new_2", "new_3", "new_4", "new_5"]);
    expect(advise(words(101, 3), { wordIdsByPhase })).toBe(102);
  });

  it("starts at a phase that only has new cards", () => {
    const previousWordIds = new Set([101, 103, 104, 105].flatMap((id) => words(id)));
    expect(advise([...previousWordIds], { previousWordIds })).toBe(102);
  });

  it("starts at the beginning of the last part when everything is known", () => {
    expect(advise(ALL_PHASES.flatMap((id) => words(id)))).toBe(104);
  });

  it("counts a word appearing in two chapters of the same phase only once", () => {
    const wordIdsByPhase = new Map(ALL_PHASES.map((id) => [id, words(id)]));
    wordIdsByPhase.set(101, ["w101_0", "w101_0", "w101_1"]);
    expect(advise(["w101_0"], { wordIdsByPhase })).toBe(101);
  });
});

describe("parseLearningStartPoint", () => {
  const valid = { phase: 103, advice: 102, origin: "chosen", noticePending: false };
  const parse = (value: unknown, path = RENEWED_PATH) =>
    parseLearningStartPoint(typeof value === "string" ? value : JSON.stringify(value), path);

  it("reads a complete start point", () => {
    expect(parse(valid)).toEqual(valid);
  });

  it.each([
    ["broken JSON", "{"],
    ["no object", "103"],
    ["an unknown phase", { ...valid, phase: 3 }],
    ["an unknown advice", { ...valid, advice: 999 }],
    ["a phase as text", { ...valid, phase: "103" }],
    ["an unknown origin", { ...valid, origin: "other" }],
    ["a notice that is no boolean", { ...valid, noticePending: 1 }],
    ["a missing field", { phase: 103, advice: 102, origin: "chosen" }],
  ])("refuses %s", (_name, value) => {
    expect(parse(value)).toBeNull();
  });

  it("reads nothing while the path follows on no other path", () => {
    const onLivePath = { ...valid, phase: 3, advice: 2 };
    expect(LEARNING_PATH.previousPath).toBeNull();
    expect(parse(onLivePath, LEARNING_PATH)).toBeNull();
    expect(parseLearningStartPoint(undefined, RENEWED_PATH)).toBeNull();
  });
});
