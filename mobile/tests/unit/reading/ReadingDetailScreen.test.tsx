import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { type RefObject, useEffect } from "react";
import type { ScrollView } from "react-native";
import ReadingDetailScreen from "../../../src/features/reading/ReadingDetailScreen";
import { useAppStore } from "../../../src/store/useAppStore";

let mockId = "reading_1";
let mockStoryState = {};
let mockScrollRef: RefObject<React.ComponentRef<typeof ScrollView> | null>;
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
  useReadingDetailController: (id: string, scrollRef: typeof mockScrollRef) => {
    mockScrollRef = scrollRef;
    mockUseEffect(() => {
      mockMounted(id);
      return () => mockUnmounted(id);
    }, []);
    return { story: null, ...mockStoryState };
  },
}));

const buildStoryState = (isCompleted: boolean, rewardXp = 0) => ({
  story: { id: "reading_1", sourceSection: "3.1", glossary: [], exercises: [] },
  isCompleted,
  rewardXp,
  viewMode: "full",
  scriptMode: "both",
  alignedParagraphs: [],
  audioParaIndices: [],
  playbackSnapshot: { activeItemId: null, status: "idle" },
});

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
    mockStoryState = buildStoryState(isCompleted);
    await render(<ReadingDetailScreen />);
    const button = screen.getByRole("button", { name: label });
    expect(button.props.accessibilityHint).toBe(hint);
    expect(screen.queryByText(/XP/)).toBeNull();
    expect(screen.queryByText(/Vandaag actief/)).toBeNull();
  });

  test("shows the first reading reward under the button and brings it into view once", async () => {
    useAppStore.setState({ practicedToday: true, currentStreak: 6 });
    mockStoryState = buildStoryState(true, 25);
    const view = await render(<ReadingDetailScreen />);

    const serialized = JSON.stringify(view.toJSON());
    const positions = [
      '"Gelezen"',
      "+25 XP voor eerste keer lezen",
      "Vandaag actief, reeks van 6 dagen",
    ].map((copy) => serialized.indexOf(copy));
    expect(positions[0]).toBeGreaterThan(-1);
    expect(positions[1]).toBeGreaterThan(positions[0]);
    expect(positions[2]).toBeGreaterThan(positions[1]);

    const reward = screen.getByTestId("reading-reward");
    expect(
      within(reward).getByTestId("streak-twig-active", { includeHiddenElements: true })
    ).toBeTruthy();
    expect(reward.parent?.props.accessibilityLiveRegion).toBe("polite");
    const scrollToEnd = jest.spyOn(mockScrollRef.current!, "scrollToEnd").mockImplementation();
    await fireEvent(reward, "layout");
    await fireEvent(reward, "layout");
    expect(scrollToEnd).toHaveBeenCalledTimes(1);
  });
});
