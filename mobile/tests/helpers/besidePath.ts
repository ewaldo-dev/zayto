import * as definition from "../../src/engine/learningPathDefinition";
import type { LearningPathDefinition } from "../../src/engine/learningPathDefinition";

/** Six small chapters in two phases, with the script beside them instead of before them. */
export const BESIDE_PATH: LearningPathDefinition = {
  phases: [
    {
      id: 101,
      displayNumber: 1,
      title: "Begroeten",
      promise: "Testfase",
      minOrder: 1,
      maxOrder: 3,
    },
    { id: 102, displayNumber: 2, title: "Familie", promise: "Testfase", minOrder: 4, maxOrder: 6 },
  ],
  parts: [
    {
      partNumber: 1,
      titleNl: "Eerste gesprekken",
      shortLabelNl: "Start",
      headerNl: "DEEL 1: EERSTE GESPREKKEN",
      phaseIds: [101, 102],
    },
  ],
  storyPlacements: {},
  scriptTrack: "beside",
  scriptSchedule: {
    roundsPerChapter: [3, 3, 3, 5, 3],
    examAfterOrder: 5,
  },
  previousPath: null,
};

/** Puts the whole app on the test path until `jest.restoreAllMocks()`. */
export function useBesidePath(): void {
  jest.replaceProperty(definition, "LEARNING_PATH", BESIDE_PATH);
}
