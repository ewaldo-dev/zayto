import { act, renderHook } from "@testing-library/react-native";
import { useScriptExamResultNavigation } from "../../../src/features/alphabet/hooks/useScriptExamResultNavigation";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock("../../../src/engine/learningProgressReader", () => ({
  readLearningProgress: () => ({ primaryAction: null }),
  readScriptPhaseSummary: () => ({ activeLesson: null }),
}));

describe("useScriptExamResultNavigation", () => {
  beforeEach(() => mockReplace.mockClear());

  async function tapBeforeSave() {
    const view = await renderHook(
      ({ isSaved }: { isSaved: boolean }) => useScriptExamResultNavigation(isSaved),
      { initialProps: { isSaved: false } }
    );
    await act(async () => view.result.current("part_two"));
    expect(mockReplace).not.toHaveBeenCalled();
    return view;
  }

  test("a waiting tap opens once, right after saving", async () => {
    const { rerender } = await tapBeforeSave();
    await rerender({ isSaved: true });
    await rerender({ isSaved: true });
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });

  test("a waiting tap is dropped when the screen is gone before saving", async () => {
    const { result, unmount } = await tapBeforeSave();
    const open = result.current;
    await unmount();
    await act(async () => open("part_one"));
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
