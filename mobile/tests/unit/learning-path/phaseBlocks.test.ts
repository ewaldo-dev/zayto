import { getLearningPath } from "../../../src/engine/learningPathMeta";
import {
  formatBlockHeaderNl,
  splitPhaseIntoBlocks,
} from "../../../src/features/learning-path/engine/learnPathPhaseModel";

const LEARNING_PHASES = getLearningPath().phases;

const range = (length: number) => Array.from({ length }, (_, idx) => idx);

describe("splitPhaseIntoBlocks", () => {
  test.each([
    [0, []],
    [1, [1]],
    [2, [2]],
    [3, [3]],
    [4, [4]],
    [5, [3, 2]],
    [6, [3, 3]],
    [7, [4, 3]],
    [8, [4, 4]],
    [9, [3, 3, 3]],
  ])("%i chapters become blocks of %j in the same order", (count, sizes) => {
    const blocks = splitPhaseIntoBlocks(range(count));
    expect(blocks.map((block) => block.length)).toEqual(sizes);
    expect(blocks.flat()).toEqual(range(count));
  });

  test("no real phase has a block of more than four chapters", () => {
    for (const { minOrder, maxOrder } of LEARNING_PHASES) {
      const sizes = splitPhaseIntoBlocks(range(maxOrder - minOrder + 1)).map((b) => b.length);
      expect(Math.max(...sizes)).toBeLessThanOrEqual(4);
    }
  });
});

describe("formatBlockHeaderNl", () => {
  test.each([
    [1, 0, 3, "Blok 1: 3 hoofdstukken"],
    [1, 1, 3, "Blok 1: nog 2 hoofdstukken"],
    [1, 2, 3, "Blok 1: nog 1 hoofdstuk"],
    [2, 3, 3, "Blok 2 klaar"],
  ])("block %i with %i of %i passed", (blockNumber, passed, total, expected) => {
    expect(formatBlockHeaderNl(blockNumber, passed, total)).toBe(expected);
  });
});
