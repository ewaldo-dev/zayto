import {
  findLearningPhaseForOrder,
  findNextLearningPhase,
  getFirstCurriculumPartLabelNl,
  getLearningPath,
  getDisplayPhaseNumber,
  isPhaseBeforeStart,
  parsePhaseExamKey,
  phaseExamKey,
  SCRIPT_PHASE_EXAM_KEY,
} from "../../../src/engine/learningPathMeta";

describe("visible phase numbering for lesson hero cards", () => {
  test.each([
    [1, 2],
    [4, 2],
    [5, 3],
    [19, 5],
    [20, 6],
    [34, 8],
    [35, 9],
    [39, 10],
    [45, 10],
  ])("maps lesson order %i to visible Fase %i (Het schrift is Fase 1)", (order, visible) => {
    const phase = findLearningPhaseForOrder(order);
    expect(phase).not.toBeNull();
    expect(getDisplayPhaseNumber(phase!.id)).toBe(visible);
  });

  test.each([0, 46, 98, 99])("returns null for non-path order %i", (order) => {
    expect(findLearningPhaseForOrder(order)).toBeNull();
  });
});

describe("phase exam keys", () => {
  test.each([1, 9, 101, 114])("reads back the key of phase %i", (phaseId) => {
    expect(phaseExamKey(phaseId)).toBe(`phase_${phaseId}`);
    expect(parsePhaseExamKey(phaseExamKey(phaseId))).toBe(phaseId);
  });

  test("has no phase id for the script exam", () => {
    expect(SCRIPT_PHASE_EXAM_KEY).toBe("phase_script");
    expect(parsePhaseExamKey(SCRIPT_PHASE_EXAM_KEY)).toBeNull();
  });

  test.each(["phase_0", "phase_01", "phase_", "phase_1a", "phase_undefined", "chapter_1", ""])(
    "rejects %p",
    (key) => {
      expect(parsePhaseExamKey(key)).toBeNull();
    }
  );

  test("rejects unknown phase ids in isPhaseBeforeStart", () => {
    const [first, second] = getLearningPath().phases;
    expect(isPhaseBeforeStart(first.id, second.id)).toBe(true);
    expect(isPhaseBeforeStart(second.id, first.id)).toBe(false);
    expect(isPhaseBeforeStart(999, first.id)).toBe(false);
    expect(isPhaseBeforeStart(999, second.id)).toBe(false);
    expect(isPhaseBeforeStart(first.id, 999)).toBe(false);
  });
});

describe("the next phase and the first part", () => {
  test("follows the order of the path, not the phase ids", () => {
    const path = getLearningPath();
    const [first, second] = path.phases;
    const moved = { ...second, id: 114, displayNumber: 12 };
    const spy = jest.replaceProperty(path, "phases", [first, moved]);
    expect(findNextLearningPhase(first.id)).toBe(moved);
    expect(findNextLearningPhase(moved.id)).toBeNull();
    expect(findNextLearningPhase(999)).toBeNull();
    spy.restore();
  });

  test("names the first part after the script", () => {
    expect(getFirstCurriculumPartLabelNl()).toBe("Deel 2");
  });
});
