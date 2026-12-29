import { act, renderHook } from "@testing-library/react-native";
import { speakingProgressRepository } from "../../../src/core/db/repositories";
import type { SpeakingOutcome } from "../../../src/core/db/repositories";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";
import { useSpeakingItemState } from "../../../src/features/dictionary/hooks/useSpeakingItemState";

const mockStates = new Map<string, { status: string; pinned: boolean }>();
const mockRead = (id: string) => mockStates.get(id) ?? { status: "unspoken", pinned: false };

jest.mock("../../../src/core/db/repositories", () => ({
  speakingProgressRepository: {
    getItemState: jest.fn((id: string) => mockRead(id)),
    togglePinned: jest.fn((id: string) => {
      mockStates.set(id, { ...mockRead(id), pinned: !mockRead(id).pinned });
    }),
    recordOutcome: jest.fn((id: string, _kind: string, status: string) => {
      mockStates.set(id, { ...mockRead(id), status });
    }),
  },
}));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({ triggerSelectionHaptic: jest.fn() }));

const renderItem = (id: string) => renderHook(() => useSpeakingItemState(id, "word"));

describe("useSpeakingItemState", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockStates.clear();
  });

  test("C1: reads the saved state and toggles the pin once with one haptic", async () => {
    mockStates.set("w1", { status: "needs_practice", pinned: false });
    const { result } = await renderItem("w1");
    expect(result.current.itemState).toMatchObject({ status: "needs_practice", pinned: false });

    await act(async () => result.current.togglePin());
    expect(speakingProgressRepository.togglePinned).toHaveBeenCalledTimes(1);
    expect(speakingProgressRepository.togglePinned).toHaveBeenCalledWith("w1", "word");
    expect(result.current.itemState).toMatchObject({ status: "needs_practice", pinned: true });
    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);
  });

  test.each<SpeakingOutcome>(["confident", "needs_practice"])(
    "C2: saves %s once and refreshes without a haptic",
    async (outcome) => {
      const { result } = await renderItem("w1");
      await act(async () => result.current.recordOutcome(outcome));
      expect(jest.mocked(speakingProgressRepository.recordOutcome).mock.calls).toEqual([
        ["w1", "word", outcome],
      ]);
      expect(result.current.itemState.status).toBe(outcome);
      expect(triggerSelectionHaptic).not.toHaveBeenCalled();
    }
  );

  test("C2: keeps the old state when saving fails", async () => {
    const { result } = await renderItem("w1");
    jest.mocked(speakingProgressRepository.recordOutcome).mockImplementationOnce(() => {
      throw new Error("disk full");
    });
    await act(async () => {
      expect(() => result.current.recordOutcome("confident")).toThrow("disk full");
    });
    expect(result.current.itemState.status).toBe("unspoken");
  });
});
