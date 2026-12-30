import { act, renderHook } from "@testing-library/react-native";
import { recordExerciseAttempt } from "../../../src/engine/tracker";
import { useWritingTrainer } from "../../../src/features/writing/hooks/useWritingTrainer";

jest.mock("../../../src/engine/tracker", () => ({
  recordExerciseAttempt: jest.fn(async () => ({ xpEarned: 8 })),
}));
jest.mock("../../../src/features/feedback/model/breadcrumbTracker", () => ({
  setActiveStudyContext: jest.fn(),
  clearActiveStudyContext: jest.fn(),
}));
jest.mock("../../../src/features/writing/hooks/useWritingController", () => ({
  useWritingController: () => ({
    stage: "freehand",
    strokes: [],
    result: null,
    checkDrawing: () => ({ tier: "pass" }),
  }),
}));

test("writing practice that the learner opened counts as voluntary", async () => {
  const { result } = await renderHook(() =>
    useWritingTrainer({
      target: null,
      trackedItemId: "w_1",
      stepType: "word_write",
      stageHints: { guided: "", copy: "", freehand: "" },
      recordConfig: {
        itemId: "w_1",
        itemType: "word",
        skillPillar: "grammar_roots",
        recordKey: "w_1",
        shouldRecord: true,
        explicitRating: 3,
      },
      completedPrimaryLabel: "Klaar",
      onCompletedPrimaryPress: jest.fn(),
    })
  );
  await act(async () => result.current.handlePrimaryPress());
  expect(recordExerciseAttempt).toHaveBeenCalledWith(
    expect.objectContaining({ itemId: "w_1", isVoluntaryPractice: true })
  );
});
