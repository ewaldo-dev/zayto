import { isEarnedResult } from "../../../src/core/progress/earnedResult";

test.each([
  ["no graded question", 0, 0, true],
  ["every answer right", 3, 3, true],
  ["exactly half", 2, 4, true],
  ["just under half", 4, 9, false],
  ["nothing right", 0, 1, false],
])("%s: %i of %i is earned: %s", (_label, correct, total, expected) => {
  expect(isEarnedResult(correct, total)).toBe(expected);
});
