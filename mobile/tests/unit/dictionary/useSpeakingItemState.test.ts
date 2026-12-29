import { act, renderHook } from "@testing-library/react-native";
import { speakingProgressRepository } from "../../../src/core/db/repositories";
import type { SpeakingItemKind, SpeakingOutcome } from "../../../src/core/db/repositories";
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

interface HookProps {
  id: string;
  kind: SpeakingItemKind;
}

const renderItem = (id: string) => {
  const seen: string[] = [];
  return renderHook(
    (props: HookProps) => {
      const value = useSpeakingItemState(props.id, props.kind);
      seen.push(`${props.id}:${value.itemState.status}`);
      return { ...value, seen };
    },
    { initialProps: { id, kind: "word" } as HookProps }
  );
};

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

  test("C8: an item change never commits the previous status", async () => {
    mockStates.set("w1", { status: "confident", pinned: true });
    mockStates.set("w2", { status: "needs_practice", pinned: false });
    const { result, rerender } = await renderItem("w1");

    await rerender({ id: "w2", kind: "word" });
    expect(result.current.itemState).toMatchObject({ status: "needs_practice", pinned: false });
    expect(result.current.seen).not.toContain("w2:confident");
  });

  test("C8: a late outcome of the old item is saved there and leaves the new state alone", async () => {
    const { result, rerender } = await renderItem("w1");
    const lateRecord = result.current.recordOutcome;
    await rerender({ id: "w2", kind: "word" });

    await act(async () => lateRecord("confident"));
    expect(speakingProgressRepository.recordOutcome).toHaveBeenCalledWith(
      "w1",
      "word",
      "confident"
    );
    expect(result.current.itemState.status).toBe("unspoken");

    await rerender({ id: "w1", kind: "word" });
    expect(result.current.itemState.status).toBe("confident");
  });
});
