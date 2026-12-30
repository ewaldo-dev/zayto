import { act, renderHook } from "@testing-library/react-native";
import { recordExerciseAttempt } from "../../../src/engine/tracker";
import { useWritingTrainer } from "../../../src/features/writing/hooks/useWritingTrainer";

const mockCheckDrawing = jest.fn();
let mockStage = "freehand";
jest.mock("../../../src/engine/tracker", () => ({
  recordExerciseAttempt: jest.fn(async () => ({ xpEarned: 8 })),
}));
jest.mock("../../../src/features/feedback/model/breadcrumbTracker", () => ({
  setActiveStudyContext: jest.fn(),
  clearActiveStudyContext: jest.fn(),
}));
jest.mock("../../../src/features/writing/hooks/useWritingController", () => ({
  useWritingController: () => ({
    stage: mockStage,
    checkDrawing: mockCheckDrawing,
    selectStage: jest.fn(),
  }),
}));

const mockRecord = jest.mocked(recordExerciseAttempt);

function openTrainer(shouldRecord = true) {
  return renderHook(
    (props: { shouldRecord: boolean }) =>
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
          shouldRecord: props.shouldRecord,
        },
        completedPrimaryLabel: "Klaar",
        onCompletedPrimaryPress: jest.fn(),
      }),
    { initialProps: { shouldRecord } }
  );
}
type Trainer = Awaited<ReturnType<typeof openTrainer>>["result"];

const check = (result: Trainer, tier: "pass" | "retry") => {
  mockCheckDrawing.mockReturnValueOnce({ tier });
  return act(async () => result.current.handlePrimaryPress());
};

beforeEach(() => {
  mockStage = "freehand";
  jest.clearAllMocks();
});

describe("help while writing freehand", () => {
  test("a first drawing that passes is recorded once, without help", async () => {
    const { result } = await openTrainer();
    await check(result, "pass");
    await check(result, "pass");
    expect(mockRecord).toHaveBeenCalledTimes(1);
    expect(mockRecord).toHaveBeenCalledWith(
      expect.objectContaining({ itemId: "w_1", isCorrect: true, wasAssisted: false })
    );
  });

  test("a pass after a failed check counts as help, also after restarting the stage", async () => {
    const { result } = await openTrainer();
    await check(result, "retry");
    expect(mockRecord).not.toHaveBeenCalled();
    await act(async () => result.current.handleSelectStage("freehand"));
    await check(result, "pass");
    expect(mockRecord).toHaveBeenCalledWith(expect.objectContaining({ wasAssisted: true }));
  });

  test("a failed check on an earlier part of the phrase counts too", async () => {
    const { result, rerender } = await openTrainer(false);
    await check(result, "retry");
    await rerender({ shouldRecord: true });
    await check(result, "pass");
    expect(mockRecord).toHaveBeenCalledWith(expect.objectContaining({ wasAssisted: true }));
  });

  test("failed checks while tracing or copying do not count", async () => {
    mockStage = "copy";
    const { result, rerender } = await openTrainer();
    await check(result, "retry");
    mockStage = "freehand";
    await rerender({ shouldRecord: true });
    await check(result, "pass");
    expect(mockRecord).toHaveBeenCalledWith(expect.objectContaining({ wasAssisted: false }));
  });

  test("a revealed hint counts as help", async () => {
    const { result } = await openTrainer();
    await act(async () => result.current.markAssisted());
    await check(result, "pass");
    expect(mockRecord).toHaveBeenCalledWith(expect.objectContaining({ wasAssisted: true }));
  });
});
