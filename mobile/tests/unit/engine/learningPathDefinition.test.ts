import { LEARNING_PHASES as definedPhases } from "../../../src/engine/learningPathDefinition";
import {
  findLearningPhase,
  getDisplayPhaseNumber,
  getLearningPath,
  LEARNING_PHASES,
} from "../../../src/engine/learningPathMeta";

describe("learning path definition", () => {
  const { phases, parts } = getLearningPath();

  test("has one list of phases, not a copy", () => {
    expect(LEARNING_PHASES).toBe(definedPhases);
    expect(phases).toBe(definedPhases);
  });

  test("numbers the phases on the screen in order, after the script phase", () => {
    expect(phases.map((phase) => phase.displayNumber)).toEqual(phases.map((_, i) => i + 2));
  });

  test("covers every chapter order once, without gaps", () => {
    let nextOrder = 1;
    for (const phase of phases) {
      expect(phase.minOrder).toBe(nextOrder);
      expect(phase.maxOrder).toBeGreaterThanOrEqual(phase.minOrder);
      nextOrder = phase.maxOrder + 1;
    }
  });

  test("puts every phase in exactly one part, in path order", () => {
    expect(parts.flatMap((part) => part.phaseIds)).toEqual(phases.map((phase) => phase.id));
  });

  test("does not invent a number for an unknown phase", () => {
    expect(findLearningPhase(999)).toBeNull();
    expect(() => getDisplayPhaseNumber(999)).toThrow("Unknown learning phase 999");
  });
});
