import { act, renderHook } from "@testing-library/react-native";
import { useScriptExamResultNavigation } from "../../../src/features/alphabet/hooks/useScriptExamResultNavigation";

const mockReplace = jest.fn();
const mockClaimOffer = jest.fn<string | null, []>(() => null);
const mockPrimaryAction = jest.fn<unknown, []>(() => null);
const mockActiveScriptLesson = jest.fn<unknown, []>(() => null);

jest.mock("expo-router", () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock("../../../src/engine/learningProgressReader", () => ({
  readLearningProgress: () => ({ primaryAction: mockPrimaryAction() }),
  readScriptPhaseSummary: () => ({ activeLesson: mockActiveScriptLesson() }),
}));
jest.mock("../../../src/features/post-session/engine/postSessionOfferEngine", () => ({
  claimPostSessionOffer: () => mockClaimOffer(),
}));

describe("useScriptExamResultNavigation", () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockClaimOffer.mockReset().mockReturnValue(null);
    mockPrimaryAction.mockReset().mockReturnValue(null);
    mockActiveScriptLesson.mockReset().mockReturnValue(null);
  });

  async function tapBeforeSave() {
    const view = await renderHook(
      ({ isSaved }: { isSaved: boolean }) => useScriptExamResultNavigation(isSaved, true),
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

  test("opens a due post-session offer before Part 2 with nextLessonId when passed", async () => {
    mockPrimaryAction.mockReturnValue({ kind: "lesson", lesson: { id: "lesson_03_slomo" } });
    mockClaimOffer.mockReturnValue("reminder");

    const { result } = await renderHook(() => useScriptExamResultNavigation(true, true));
    await act(async () => result.current("part_two"));

    expect(mockClaimOffer).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/reminder-offer",
      params: { nextLessonId: "lesson_03_slomo" },
    });
  });

  test("opens a due save offer before Part 1 with nextScriptLessonId when passed", async () => {
    mockActiveScriptLesson.mockReturnValue({ id: "script_01_letters_a" });
    mockClaimOffer.mockReturnValue("save");

    const { result } = await renderHook(() => useScriptExamResultNavigation(true, true));
    await act(async () => result.current("part_one"));

    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/save-progress",
      params: { nextScriptLessonId: "script_01_letters_a" },
    });
  });

  test("never claims a post-session offer when allowOffer is false (failed or aborted)", async () => {
    mockActiveScriptLesson.mockReturnValue({ id: "script_01_letters_a" });
    mockClaimOffer.mockReturnValue("reminder");

    const { result } = await renderHook(() => useScriptExamResultNavigation(true, false));
    await act(async () => result.current("part_one"));

    expect(mockClaimOffer).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/alphabet/lesson/[id]",
      params: { id: "script_01_letters_a" },
    });
  });
});
