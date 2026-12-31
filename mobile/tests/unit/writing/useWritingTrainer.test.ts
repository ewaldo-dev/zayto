import { act, renderHook } from "@testing-library/react-native";
import { triggerNotificationHaptic } from "../../../src/core/utils/hapticsUtils";
import { playCue } from "../../../src/engine/feedbackSounds";
import { recordExerciseAttempt } from "../../../src/engine/tracker";
import { useWritingTrainer } from "../../../src/features/writing/hooks/useWritingTrainer";

const mockCheckDrawing = jest.fn();
let mockStage = "freehand";
let mockCanAdvance = false;
let mockEvaluation: { tier: string } | null = null;
jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));
jest.mock("../../../src/engine/audio", () => ({ suraytAudio: { stop: jest.fn() } }));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));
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
    canAdvance: mockCanAdvance,
    evaluation: mockEvaluation,
    advanceStage: jest.fn(),
    checkDrawing: mockCheckDrawing,
    selectStage: jest.fn(),
  }),
}));

const mockRecord = jest.mocked(recordExerciseAttempt);

function openTrainer(shouldRecord = true) {
  return renderHook(
    (props: { shouldRecord: boolean; itemId?: string }) =>
      useWritingTrainer({
        target: null,
        trackedItemId: props.itemId ?? "w_1",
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
    { initialProps: { shouldRecord } as { shouldRecord: boolean; itemId?: string } }
  );
}
type Trainer = Awaited<ReturnType<typeof openTrainer>>["result"];

const check = (result: Trainer, tier: "pass" | "retry") => {
  mockCheckDrawing.mockReturnValueOnce({ tier });
  return act(async () => result.current.handlePrimaryPress());
};

beforeEach(() => {
  mockStage = "freehand";
  mockCanAdvance = false;
  mockEvaluation = null;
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

describe("cues of the writing trainer", () => {
  const cues = () => jest.mocked(playCue).mock.calls.map(([cue]) => cue);

  test("every stage sounds, without a second haptic, and a new item starts over", async () => {
    const { result, rerender } = await openTrainer();
    for (const stage of ["guided", "copy", "freehand"]) {
      mockStage = stage;
      await rerender({ shouldRecord: true });
      await check(result, "pass");
    }
    expect(cues()).toEqual(["correct-1", "correct-1", "correct-2"]);
    await rerender({ shouldRecord: true, itemId: "w_2" });
    await check(result, "retry");
    await check(result, "pass");
    expect(cues().slice(3)).toEqual(["wrong", "correct-1"]);
    expect(triggerNotificationHaptic).not.toHaveBeenCalled();
  });

  test("a new item starts the run over without a wrong answer in between", async () => {
    const { result, rerender } = await openTrainer();
    for (let i = 0; i < 3; i += 1) await check(result, "pass");
    await rerender({ shouldRecord: true, itemId: "w_2" });
    await check(result, "pass");
    expect(cues().at(-1)).toBe("correct-1");
  });

  test("the next stage and the last button are silent", async () => {
    mockCanAdvance = true;
    const { result, rerender } = await openTrainer();
    await act(async () => result.current.handlePrimaryPress());
    mockCanAdvance = false;
    mockEvaluation = { tier: "pass" };
    await rerender({ shouldRecord: true });
    await act(async () => result.current.handlePrimaryPress());
    expect(cues()).toEqual([]);
  });

  test("a second tap on the same failed drawing does not sound again", async () => {
    const { result, rerender } = await openTrainer();
    await check(result, "retry");
    mockEvaluation = { tier: "retry" };
    await rerender({ shouldRecord: true });
    await check(result, "retry");
    expect(cues()).toEqual(["wrong"]);
  });
});
