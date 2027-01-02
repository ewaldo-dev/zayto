import mockReact from "react";
import { Text as mockText } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import DictionaryScreen from "../../../src/features/dictionary/DictionaryScreen";

const mockSetParams = jest.fn();
const mockPush = jest.fn();
const mockUseLocalSearchParams = jest.fn();
const mockStopAudio = jest.fn();
const mockCloseDetail = jest.fn();
const mockSetSelectedLetter = jest.fn();
let mockSelectedEntry: object | null = null;
let mockSelectedLetter: object | null = null;

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: { stop: () => mockStopAudio() },
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, setParams: mockSetParams }),
  useLocalSearchParams: () => mockUseLocalSearchParams(),
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: mockReact.ReactNode }) => children,
}));

jest.mock("../../../src/components/suryoye-ui/layout/KeyboardScrollSpacer", () => ({
  KeyboardScrollSpacer: () => null,
}));

jest.mock("../../../src/features/alphabet/hooks/useAlphabetHubController", () => ({
  useAlphabetHubController: () => ({
    selectedLetter: mockSelectedLetter,
    setSelectedLetter: mockSetSelectedLetter,
  }),
}));

jest.mock("../../../src/features/alphabet/components/AlphabetReferencePane", () => ({
  AlphabetReferencePane: ({
    showPracticeAction,
    insideTabBar,
  }: {
    showPracticeAction?: boolean;
    insideTabBar?: boolean;
  }) =>
    mockReact.createElement(
      mockText,
      { testID: "alphabet-pane" },
      `${String(showPracticeAction)}:${String(insideTabBar)}`
    ),
}));

jest.mock("../../../src/features/reading/components/ReferenceLibraryPane", () => ({
  ReferenceLibraryPane: ({ mode }: { mode: string }) =>
    mockReact.createElement(mockText, { testID: "ref-pane" }, mode),
}));

jest.mock("../../../src/features/dictionary/components/AlphabetIndexRail", () => ({
  AlphabetIndexRail: () => null,
}));
jest.mock("../../../src/features/dictionary/components/AlphabetModeBar", () => ({
  AlphabetModeBar: () => null,
}));
jest.mock("../../../src/features/dictionary/components/AlphabetPickerModal", () => ({
  AlphabetPickerModal: () => null,
}));
jest.mock("../../../src/features/dictionary/components/DictionaryHeader", () => ({
  DictionaryHeader: () => mockReact.createElement(mockText, { testID: "dict-header" }, "words"),
}));
jest.mock("../../../src/features/dictionary/components/DictionaryListChrome", () => ({
  DictionaryEmptyState: () => null,
  DictionarySectionHeader: () => null,
}));
jest.mock("../../../src/features/dictionary/components/DictionaryOptionsSheet", () => ({
  DictionaryOptionsSheet: () => null,
}));
jest.mock("../../../src/features/dictionary/components/DictionaryWordRow", () => ({
  DictionaryWordRow: () => null,
}));
jest.mock("../../../src/features/paradigms/components/ParadigmModal", () => ({
  ParadigmModal: () => null,
}));
jest.mock("../../../src/features/dictionary/components/WordDetailModal", () => ({
  WordDetailModal: () => null,
}));

jest.mock("../../../src/features/dictionary/useDictionaryController", () => ({
  useDictionaryController: () => ({
    query: "",
    filteredEntries: [],
    counts: { learned: 0 },
    effectiveFilter: "all",
    visualSortMode: "curriculum",
    sortMode: "curriculum",
    recentSearches: [],
    isSearching: false,
    isAlphaMode: false,
    effectiveActiveLetter: "",
    alphabetIndex: [],
    paradigmMatches: [],
    selectedParadigm: null,
    handleOpenParadigmMatch: jest.fn(),
    handleCloseParadigm: jest.fn(),
    handleBackFromParadigm: jest.fn(),
    flatResult: { items: [], stickyHeaderIndices: [] },
    listAnimatedStyle: {},
    handleViewableItemsChanged: { current: jest.fn() },
    viewabilityConfigRef: { current: {} },
    getItemLayout: undefined,
    handleScrollToIndexFailed: jest.fn(),
    handleChangeQuery: jest.fn(),
    recordRecentSearch: jest.fn(),
    handleSelectSuggestion: jest.fn(),
    handleChangeFilter: jest.fn(),
    handleChangeSortMode: jest.fn(),
    handleResetFilters: jest.fn(),
    handleJumpToEntry: jest.fn(),
    handleOpenDetail: jest.fn(),
    handleCloseDetail: mockCloseDetail,
    handleNavigateBackDetail: jest.fn(),
    handleOpenConjugations: jest.fn(),
    handleSelectRelatedWord: jest.fn(),
    handlePlayAudio: jest.fn(),
    setOptionsVisible: jest.fn(),
    setAlphabetPickerVisible: jest.fn(),
    setSelectedVerb: jest.fn(),
    optionsVisible: false,
    alphabetPickerVisible: false,
    selectedEntry: mockSelectedEntry,
    selectedContext: null,
    detailHistory: [],
    activeLessonOrder: 1,
    selectedVerb: null,
    selectedConjugations: [],
    primaryRowLanguage: "surayt",
  }),
}));

describe("DictionaryScreen section param synchronization", () => {
  beforeEach(() => {
    mockSetParams.mockClear();
    mockPush.mockClear();
    mockUseLocalSearchParams.mockReset();
    mockStopAudio.mockClear();
    mockCloseDetail.mockClear();
    mockSetSelectedLetter.mockClear();
    mockSelectedEntry = null;
    mockSelectedLetter = null;
  });

  it("syncs taps without 1-frame bounce and accepts repeated deep links", async () => {
    mockUseLocalSearchParams.mockReturnValue({ section: "surcofo" });
    const { getByTestId, queryByTestId, rerender } = await render(<DictionaryScreen />);

    expect(getByTestId("ref-pane").props.children).toBe("surcofo");

    // User taps Woordenboek while URL param is still asynchronously "surcofo".
    await fireEvent.press(getByTestId("naslag-tab-words"));
    expect(mockSetParams).toHaveBeenCalledWith({ section: "words" });
    expect(getByTestId("dict-header")).toBeTruthy();
    expect(queryByTestId("ref-pane")).toBeNull();

    // Re-render before URL param updates: must NOT bounce back to surcofo.
    await rerender(<DictionaryScreen />);
    expect(getByTestId("dict-header")).toBeTruthy();
    expect(queryByTestId("ref-pane")).toBeNull();

    // URL param catches up to "words".
    mockUseLocalSearchParams.mockReturnValue({ section: "words" });
    await rerender(<DictionaryScreen />);
    expect(getByTestId("dict-header")).toBeTruthy();

    // Repeated external deep link to "surcofo" activates surcofo again.
    mockUseLocalSearchParams.mockReturnValue({ section: "surcofo" });
    await rerender(<DictionaryScreen />);
    expect(getByTestId("ref-pane").props.children).toBe("surcofo");
  });

  it("does not stick pending state when tapping the already active tab", async () => {
    mockUseLocalSearchParams.mockReturnValue({ section: "words" });
    const { getByTestId, rerender } = await render(<DictionaryScreen />);

    expect(getByTestId("dict-header")).toBeTruthy();

    // Tap the already active Woordenboek tab.
    await fireEvent.press(getByTestId("naslag-tab-words"));
    expect(mockSetParams).not.toHaveBeenCalled();

    // Subsequent external deep link to surcofo must still switch immediately.
    mockUseLocalSearchParams.mockReturnValue({ section: "surcofo" });
    await rerender(<DictionaryScreen />);
    expect(getByTestId("ref-pane").props.children).toBe("surcofo");
  });

  it("ignores lagging local setParams on rapid double tab tap (surcofo -> words -> readings)", async () => {
    mockUseLocalSearchParams.mockReturnValue({ section: "surcofo" });
    const { getByTestId, rerender } = await render(<DictionaryScreen />);

    await fireEvent.press(getByTestId("naslag-tab-words"));
    await fireEvent.press(getByTestId("naslag-tab-readings"));
    expect(getByTestId("ref-pane").props.children).toBe("readings");

    // Lagging "words" param arrives while UI is already on "readings".
    mockUseLocalSearchParams.mockReturnValue({ section: "words" });
    await rerender(<DictionaryScreen />);
    expect(getByTestId("ref-pane").props.children).toBe("readings");

    // Final "readings" param catches up.
    mockUseLocalSearchParams.mockReturnValue({ section: "readings" });
    await rerender(<DictionaryScreen />);
    expect(getByTestId("ref-pane").props.children).toBe("readings");
  });

  it("applies external deep link even when a local setParams to another section is in flight", async () => {
    mockUseLocalSearchParams.mockReturnValue({ section: "readings" });
    const { getByTestId, rerender } = await render(<DictionaryScreen />);

    // Local tap requests "words" (still in flight).
    await fireEvent.press(getByTestId("naslag-tab-words"));
    expect(getByTestId("dict-header")).toBeTruthy();

    // External deep link arrives for "surcofo" (not in pendingSections).
    mockUseLocalSearchParams.mockReturnValue({ section: "surcofo" });
    await rerender(<DictionaryScreen />);
    expect(getByTestId("ref-pane").props.children).toBe("surcofo");
  });

  it("switches inline to Olafbeṯ pane via tab tap and accepts section=alphabet deep links", async () => {
    mockUseLocalSearchParams.mockReturnValue({ section: "words" });
    const { getByTestId, queryByTestId, rerender } = await render(<DictionaryScreen />);

    expect(queryByTestId("alphabet-pane")).toBeNull();

    await fireEvent.press(getByTestId("naslag-tab-alphabet"));
    expect(mockSetParams).toHaveBeenCalledWith({ section: "alphabet" });
    expect(mockPush).not.toHaveBeenCalled();
    expect(getByTestId("alphabet-pane").props.children).toBe("true:true");
    expect(queryByTestId("dict-header")).toBeNull();

    mockUseLocalSearchParams.mockReturnValue({ section: "alphabet" });
    await rerender(<DictionaryScreen />);
    expect(getByTestId("alphabet-pane")).toBeTruthy();

    mockUseLocalSearchParams.mockReturnValue({ section: "readings" });
    await rerender(<DictionaryScreen />);
    expect(getByTestId("ref-pane").props.children).toBe("readings");
    expect(queryByTestId("alphabet-pane")).toBeNull();
  });

  it("drops the queue on returning to the routed section, so a later deep link applies", async () => {
    mockUseLocalSearchParams.mockReturnValue({ section: "words" });
    const { getByTestId, rerender } = await render(<DictionaryScreen />);

    // Both taps land before the route param ever leaves "words".
    await fireEvent.press(getByTestId("naslag-tab-readings"));
    await fireEvent.press(getByTestId("naslag-tab-words"));

    mockUseLocalSearchParams.mockReturnValue({ section: "readings" });
    await rerender(<DictionaryScreen />);
    expect(getByTestId("ref-pane").props.children).toBe("readings");
  });

  it("keeps a visited section mounted but hidden from screen readers", async () => {
    mockUseLocalSearchParams.mockReturnValue({ section: "words" });
    const { getByTestId, queryByTestId } = await render(<DictionaryScreen />);

    await fireEvent.press(getByTestId("naslag-tab-readings"));
    expect(queryByTestId("dict-header")).toBeNull();
    expect(queryByTestId("dict-header", { includeHiddenElements: true })).toBeTruthy();
  });

  it("stops audio and closes the word sheet when a deep link hides the word list", async () => {
    mockUseLocalSearchParams.mockReturnValue({ section: "words" });
    mockSelectedEntry = {};
    const { rerender } = await render(<DictionaryScreen />);
    expect(mockStopAudio).not.toHaveBeenCalled();
    expect(mockCloseDetail).not.toHaveBeenCalled();

    mockUseLocalSearchParams.mockReturnValue({ section: "surcofo" });
    await rerender(<DictionaryScreen />);
    expect(mockStopAudio).toHaveBeenCalledTimes(1);
    expect(mockCloseDetail).toHaveBeenCalled();
  });

  it("closes the letter sheet of a hidden alphabet section", async () => {
    mockUseLocalSearchParams.mockReturnValue({ section: "alphabet" });
    const { rerender } = await render(<DictionaryScreen />);
    mockSelectedLetter = {};

    mockUseLocalSearchParams.mockReturnValue({ section: "words" });
    await rerender(<DictionaryScreen />);
    expect(mockSetSelectedLetter).toHaveBeenCalledWith(null);
  });
});
