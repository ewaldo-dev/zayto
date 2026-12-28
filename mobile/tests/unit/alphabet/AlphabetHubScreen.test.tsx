import React from "react";
import { Dimensions, PixelRatio, StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import AlphabetHubScreen from "../../../src/features/alphabet/AlphabetHubScreen";
import { computeGridCardWidth } from "../../../src/theme/layout";

jest.mock("lucide-react-native", () => ({
  ArrowLeft: () => null,
  ArrowUpDown: () => null,
  Bookmark: () => null,
  Info: () => null,
  Play: () => null,
  Search: () => null,
  Volume2: () => null,
  X: () => null,
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("../../../src/components/suryoye-ui/layout/KeyboardScrollSpacer", () => ({
  KeyboardScrollSpacer: () => null,
}));

jest.mock("../../../src/engine/useAudioPlaybackState", () => ({
  useAudioPlaybackState: () => ({
    activeItemId: null,
    errorItemId: null,
    status: "idle",
  }),
  useAudioItemPlaybackStatus: () => "idle",
}));

const mockLetters = [
  {
    id: "alpha_01_a",
    orderSyriac: 1,
    orderLatin: 1,
    nameLat: "Olaf",
    latinChar: "a",
    latinUpper: "A",
    phoneticValue: "-",
    sertoIsolated: "ܐ",
    sertoInitial: "ܐ",
    sertoMedial: "ـܐ",
    sertoFinal: "ـܐ",
    joiningType: "right_only",
    exampleInitialSerto: "",
    exampleMedialSerto: "",
    exampleFinalSerto: "",
    isBegadkefat: false,
    begadkefatExamples: [],
    pronunciationNoteNl: "",
    examples: [],
    audioUrl: null,
    audioAltUrl: null,
    audioVerified: false,
    audioKind: "none",
    audioExampleLabel: "",
  },
  {
    id: "alpha_04_g",
    orderSyriac: 4,
    orderLatin: 4,
    nameLat: "Gomal",
    latinChar: "g",
    latinUpper: "G",
    phoneticValue: "g",
    sertoIsolated: "ܓ",
    sertoInitial: "ܓـ",
    sertoMedial: "ـܓـ",
    sertoFinal: "ـܓ",
    joiningType: "dual",
    exampleInitialSerto: "",
    exampleMedialSerto: "",
    exampleFinalSerto: "",
    isBegadkefat: true,
    begadkefatExamples: [],
    pronunciationNoteNl: "",
    examples: [],
    audioUrl: null,
    audioAltUrl: null,
    audioVerified: false,
    audioKind: "none",
    audioExampleLabel: "",
  },
];

jest.mock("../../../src/features/alphabet/hooks/useAlphabetHubController", () => ({
  useAlphabetHubController: () => ({
    activeTab: "letters",
    setActiveTab: jest.fn(),
    activeFilter: "base",
    selectFilter: jest.fn(),
    searchQuery: "",
    setSearchQuery: jest.fn(),
    sortOrder: "syriac",
    toggleSortOrder: jest.fn(),
    showJoiningInfo: false,
    setShowJoiningInfo: jest.fn(),
    counts: { base: 22, variants: 9, rightOnly: 8, saved: 0, all: 31 },
    vowelSummary: { suraytVowelCount: 7 },
    filterSegments: [{ key: "base", label: "Basis (22)" }],
    allLetters: mockLetters,
    visibleLetters: mockLetters,
    allVowels: [],
    savedLetterIds: new Set<string>(),
    selectedLetter: null,
    setSelectedLetter: jest.fn(),
    toggleSavedLetter: jest.fn(),
    openPractice: jest.fn(),
    openLetterWrite: jest.fn(),
    openVowelsTab: jest.fn(),
    goBack: jest.fn(),
  }),
}));

describe("AlphabetHubScreen responsive layout", () => {
  let pixelRatioSpy: jest.SpyInstance;

  beforeEach(() => {
    pixelRatioSpy = jest.spyOn(PixelRatio, "get").mockReturnValue(1.5);
  });

  afterEach(() => {
    pixelRatioSpy.mockRestore();
    jest.restoreAllMocks();
  });

  test("uses 2-column width and stacked search/sort row on 320dp viewport", async () => {
    const getDimsSpy = jest.spyOn(Dimensions, "get").mockReturnValue({
      width: 320,
      height: 533,
      scale: 1.5,
      fontScale: 1,
    });

    const { getByTestId } = await render(<AlphabetHubScreen />);
    const searchRowStyle = StyleSheet.flatten(getByTestId("alphabet-search-sort-row").props.style);
    expect(searchRowStyle.flexDirection).toBe("column");

    const gridStyle = StyleSheet.flatten(getByTestId("alphabet-letter-grid").props.style);
    expect(gridStyle.alignItems).toBe("stretch");

    const expectedTwoCol = computeGridCardWidth(288, 2, 10, 1.5);
    const cardStyle = StyleSheet.flatten(getByTestId("letter-card-alpha_01_a").props.style);
    expect(cardStyle.width).toBeCloseTo(expectedTwoCol, 5);

    await fireEvent(getByTestId("alphabet-letter-grid"), "layout", {
      nativeEvent: { layout: { width: 280 } },
    });
    const updatedCardStyle = StyleSheet.flatten(getByTestId("letter-card-alpha_01_a").props.style);
    expect(updatedCardStyle.width).toBeCloseTo(computeGridCardWidth(280, 2, 10, 1.5), 5);
    getDimsSpy.mockRestore();
  });

  test("keeps 3-column width and single-row search/sort on 390dp viewport", async () => {
    const getDimsSpy = jest.spyOn(Dimensions, "get").mockReturnValue({
      width: 390,
      height: 844,
      scale: 3,
      fontScale: 1,
    });
    pixelRatioSpy.mockReturnValue(3);

    const { getByTestId } = await render(<AlphabetHubScreen />);
    const searchRowStyle = StyleSheet.flatten(getByTestId("alphabet-search-sort-row").props.style);
    expect(searchRowStyle.flexDirection).toBe("row");

    const expectedThreeCol = computeGridCardWidth(358, 3, 10, 3);
    const cardStyle = StyleSheet.flatten(getByTestId("letter-card-alpha_01_a").props.style);
    expect(cardStyle.width).toBeCloseTo(expectedThreeCol, 5);
    getDimsSpy.mockRestore();
  });
});
