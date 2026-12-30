import { act, renderHook } from "@testing-library/react-native";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
} from "../../../src/core/utils/hapticsUtils";
import { evaluateDrawing } from "../../../src/features/writing/engine/writingEvaluatorEngine";
import { useWritingController } from "../../../src/features/writing/hooks/useWritingController";
import type { WritingTarget } from "../../../src/features/writing/model/writingTypes";

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
  triggerSelectionHaptic: jest.fn(),
}));
jest.mock("../../../src/features/writing/engine/writingEvaluatorEngine", () => ({
  evaluateDrawing: jest.fn(),
  isPointNearTarget: () => true,
}));

describe("useWritingController check", () => {
  beforeEach(() => jest.clearAllMocks());

  test.each([
    ["pass", [["success"]], []],
    ["retry", [], [["light"]]],
  ])("%s gives one haptic", async (tier, notifications, impacts) => {
    jest.mocked(evaluateDrawing).mockReturnValue({ tier } as never);
    const target = { id: "w1" } as WritingTarget;
    const { result } = await renderHook(() => useWritingController(target));
    await act(async () => {
      result.current.checkDrawing();
    });
    expect(jest.mocked(triggerNotificationHaptic).mock.calls).toEqual(notifications);
    expect(jest.mocked(triggerImpactHaptic).mock.calls).toEqual(impacts);
  });
});
