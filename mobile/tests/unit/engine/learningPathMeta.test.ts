import {
  findLearningPhaseForOrder,
  findPhaseExamKeyForOrder,
  getDisplayPhaseNumber,
  isAnyPhaseExamKey,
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
    expect(isAnyPhaseExamKey(phaseExamKey(phaseId))).toBe(true);
  });

  test("counts the script exam as a phase exam without a phase id", () => {
    expect(SCRIPT_PHASE_EXAM_KEY).toBe("phase_script");
    expect(parsePhaseExamKey(SCRIPT_PHASE_EXAM_KEY)).toBeNull();
    expect(isAnyPhaseExamKey(SCRIPT_PHASE_EXAM_KEY)).toBe(true);
  });

  test.each(["phase_0", "phase_01", "phase_", "phase_1a", "phase_undefined", "chapter_1", ""])(
    "rejects %p",
    (key) => {
      expect(parsePhaseExamKey(key)).toBeNull();
      expect(isAnyPhaseExamKey(key)).toBe(false);
    }
  );

  test("finds the phase exam that covers a chapter", () => {
    expect(findPhaseExamKeyForOrder(5)).toBe("phase_2");
    expect(findPhaseExamKeyForOrder(98)).toBeNull();
  });
});
