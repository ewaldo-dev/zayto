import { render, screen } from "@testing-library/react-native";
import { useEffect } from "react";
import ReadingDetailScreen from "../../../src/features/reading/ReadingDetailScreen";

let mockId = "reading_1";
let mockStoryState = {};
const mockMounted = jest.fn();
const mockUnmounted = jest.fn();

jest.mock("lucide-react-native", () => new Proxy({}, { get: () => () => null }));
jest.mock("expo-router", () => ({
  useRouter: () => ({}),
  useLocalSearchParams: () => ({ id: mockId }),
}));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock("../../../src/core/db/repositories", () => ({}));
jest.mock("../../../src/features/reading/components/ReadingAudioBar", () => ({
  ReadingAudioBar: () => null,
}));
jest.mock("../../../src/features/reading/components/ReadingGlossarySheet", () => ({
  ReadingGlossarySheet: () => null,
}));
jest.mock("../../../src/features/reading/components/ReadingParagraphCard", () => ({
  ReadingParagraphCard: () => null,
}));
const mockUseEffect = useEffect;
jest.mock("../../../src/features/reading/hooks/useReadingDetailController", () => ({
  useReadingDetailController: (id: string) => {
    mockUseEffect(() => {
      mockMounted(id);
      return () => mockUnmounted(id);
    }, []);
    return { story: null, ...mockStoryState };
  },
}));

describe("ReadingDetailScreen", () => {
  test("starts with fresh state when the route switches to another story", async () => {
    const view = await render(<ReadingDetailScreen />);
    mockId = "reading_2";
    await view.rerender(<ReadingDetailScreen />);
    expect(mockUnmounted).toHaveBeenCalledWith("reading_1");
    expect(mockMounted).toHaveBeenLastCalledWith("reading_2");
  });

  test.each([
    [false, "Markeer als gelezen", undefined],
    [true, "Gelezen", "Tik om dit ongedaan te maken"],
  ])("labels the read button when completed is %s", async (isCompleted, label, hint) => {
    mockStoryState = {
      story: { id: "reading_1", sourceSection: "3.1", glossary: [], exercises: [] },
      isCompleted,
      viewMode: "full",
      scriptMode: "both",
      alignedParagraphs: [],
      audioParaIndices: [],
      playbackSnapshot: { activeItemId: null, status: "idle" },
    };
    await render(<ReadingDetailScreen />);
    const button = screen.getByRole("button", { name: label });
    expect(button.props.accessibilityHint).toBe(hint);
    expect(screen.queryByText(/XP/)).toBeNull();
  });
});
