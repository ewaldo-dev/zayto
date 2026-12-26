import mockReact from "react";
import { fireEvent, render } from "@testing-library/react-native";
import ReadingDetailScreen from "../../../src/features/reading/ReadingDetailScreen";
import ReadingExercisesScreen from "../../../src/features/reading/ReadingExercisesScreen";
import SurcofoDetailScreen from "../../../src/features/reading/SurcofoDetailScreen";

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockCanGoBack = jest.fn();
const mockUseLocalSearchParams = jest.fn();
const mockUseReadingDetailController = jest.fn();
const mockGetReadingTextById = jest.fn();
const mockGetSurcofoSections = jest.fn();
const mockGetGrammarSectionById = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: mockBack,
    replace: mockReplace,
    push: mockPush,
    canGoBack: mockCanGoBack,
  }),
  useLocalSearchParams: () => mockUseLocalSearchParams(),
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: mockReact.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("lucide-react-native", () => ({
  ArrowLeft: () => null,
  BookOpen: () => null,
  CheckCircle2: () => null,
  ChevronLeft: () => null,
  ChevronRight: () => null,
  Circle: () => null,
  ClipboardList: () => null,
  HelpCircle: () => null,
}));

jest.mock("../../../src/features/reading/hooks/useReadingDetailController", () => ({
  useReadingDetailController: () => mockUseReadingDetailController(),
}));

jest.mock("../../../src/core/db/repositories", () => ({
  studyContentRepository: {
    getReadingTextById: (id: string) => mockGetReadingTextById(id),
    getReadingPreferences: () => ({ scriptMode: "both" }),
    getExerciseProgress: () => ({}),
    getSurcofoSections: () => mockGetSurcofoSections(),
    getGrammarSectionById: (id: string) => mockGetGrammarSectionById(id),
  },
}));

jest.mock("../../../src/features/reading/components/ReadingAudioBar", () => ({
  ReadingAudioBar: () => null,
}));
jest.mock("../../../src/features/reading/components/ReadingGlossarySheet", () => ({
  ReadingGlossarySheet: () => null,
}));
jest.mock("../../../src/features/reading/components/ReadingPaginationBar", () => ({
  ReadingPaginationBar: () => null,
}));
jest.mock("../../../src/features/reading/components/ReadingParagraphCard", () => ({
  ReadingParagraphCard: () => null,
}));
jest.mock("../../../src/features/reading/components/ReadingStoryControls", () => ({
  ReadingStoryControls: () => null,
}));
jest.mock("../../../src/features/reading/components/ExerciseSummaryHeader", () => ({
  ExerciseSummaryHeader: () => null,
}));
jest.mock("../../../src/features/reading/components/ExerciseFocusView", () => ({
  ExerciseFocusView: () => null,
}));
jest.mock("../../../src/features/reading/components/ExerciseStorySheet", () => ({
  ExerciseStorySheet: () => null,
}));
jest.mock("../../../src/features/reading/components/GrammarTermSheet", () => ({
  GrammarTermSheet: () => null,
}));
jest.mock("../../../src/features/reading/components/GroupedGrammarCard", () => ({
  GroupedGrammarCard: () => null,
}));
jest.mock("../../../src/features/reading/components/OpenQuestionCard", () => ({
  OpenQuestionCard: () => null,
}));
jest.mock("../../../src/features/reading/components/StudyTableCard", () => ({
  StudyTableCard: () => null,
}));

const sampleStory = {
  id: "reading_1",
  sourceSection: "1.1",
  orderIndex: 1,
  titleNl: "Voorbeeldverhaal",
  titleSuraytLat: "Tašciṯo",
  titleSuraytSerto: "ܬܫܥܝܬܐ",
  paragraphs: [],
  glossary: [],
  exercises: [],
};

const sampleSurcofo = {
  id: "sec_1",
  sourceSection: "1.1",
  titleNl: "Lidwoorden",
  summaryNl: "Samenvatting",
  blocks: { paragraphs: [], tables: [], subSections: [] },
};

describe("Reading & Surcofo back navigation fallbacks", () => {
  beforeEach(() => {
    mockBack.mockClear();
    mockReplace.mockClear();
    mockPush.mockClear();
    mockCanGoBack.mockReset();
    mockUseLocalSearchParams.mockReturnValue({ id: "reading_1" });
    mockUseReadingDetailController.mockReturnValue({
      story: null,
      audioParaIndices: [],
      alignedParagraphs: [],
      playbackSnapshot: { activeItemId: null, status: "idle" },
    });
    mockGetReadingTextById.mockReturnValue(null);
    mockGetSurcofoSections.mockReturnValue([]);
    mockGetGrammarSectionById.mockReturnValue(null);
  });

  it("ReadingDetailScreen uses router.back() when canGoBack() is true and replaces to readings when false", async () => {
    mockCanGoBack.mockReturnValue(true);
    const view1 = await render(<ReadingDetailScreen />);
    await fireEvent.press(view1.getByLabelText("Terug"));
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();

    mockBack.mockClear();
    mockCanGoBack.mockReturnValue(false);
    const view2 = await render(<ReadingDetailScreen />);
    await fireEvent.press(view2.getByLabelText("Terug"));
    expect(mockBack).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/(tabs)/dictionary",
      params: { section: "readings" },
    });
  });

  it("ReadingExercisesScreen replaces to /reading/[id] when story exists and to readings when missing", async () => {
    mockCanGoBack.mockReturnValue(true);
    const backView = await render(<ReadingExercisesScreen />);
    await fireEvent.press(backView.getByLabelText("Terug"));
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();

    mockBack.mockClear();
    mockCanGoBack.mockReturnValue(false);
    const missingView = await render(<ReadingExercisesScreen />);
    await fireEvent.press(missingView.getByLabelText("Terug"));
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/(tabs)/dictionary",
      params: { section: "readings" },
    });

    mockReplace.mockClear();
    mockGetReadingTextById.mockReturnValue(sampleStory);
    const storyView = await render(<ReadingExercisesScreen />);
    await fireEvent.press(storyView.getByLabelText("Terug"));
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/reading/[id]",
      params: { id: "reading_1" },
    });
  });

  it("SurcofoDetailScreen uses router.back() when canGoBack() is true and replaces to surcofo when false", async () => {
    mockUseLocalSearchParams.mockReturnValue({ id: "sec_1" });
    mockGetSurcofoSections.mockReturnValue([sampleSurcofo]);

    mockCanGoBack.mockReturnValue(true);
    const view1 = await render(<SurcofoDetailScreen />);
    await fireEvent.press(view1.getByLabelText("Terug"));
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();

    mockBack.mockClear();
    mockCanGoBack.mockReturnValue(false);
    const view2 = await render(<SurcofoDetailScreen />);
    await fireEvent.press(view2.getByLabelText("Terug"));
    expect(mockBack).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/(tabs)/dictionary",
      params: { section: "surcofo" },
    });
  });
});
