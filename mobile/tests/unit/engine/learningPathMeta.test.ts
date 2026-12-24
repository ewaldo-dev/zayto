import {
  findLearningPhaseForOrder,
  getDisplayPhaseNumber,
  getDisplayPhaseNumberForOrder,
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
    expect(getDisplayPhaseNumberForOrder(order)).toBe(visible);
  });

  test.each([0, 46, 98, 99])("returns null for non-path order %i", (order) => {
    expect(findLearningPhaseForOrder(order)).toBeNull();
    expect(getDisplayPhaseNumberForOrder(order)).toBeNull();
  });
});
