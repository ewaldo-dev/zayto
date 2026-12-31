import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import {
  AlphabetReferencePane,
  type AlphabetHubController,
} from "../../../src/features/alphabet/components/AlphabetReferencePane";

const mockKeyboardSpacer = jest.fn();

jest.mock("lucide-react-native", () => ({
  ArrowUpDown: () => null,
  Bookmark: () => null,
  ChevronDown: () => null,
  ChevronUp: () => null,
  Info: () => null,
  Play: () => null,
  Search: () => null,
  Volume2: () => null,
  X: () => null,
}));

jest.mock("../../../src/components/suryoye-ui/layout/KeyboardScrollSpacer", () => ({
  KeyboardScrollSpacer: (props: { insideTabBar?: boolean }) => {
    mockKeyboardSpacer(props);
    return null;
  },
}));

jest.mock("../../../src/engine/useAudioPlaybackState", () => ({
  useAudioPlaybackState: () => ({
    activeItemId: null,
    errorItemId: null,
    status: "idle",
  }),
  useAudioItemPlaybackStatus: () => "idle",
}));

const sampleLetter = {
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
  joiningType: "right_only" as const,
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
  audioKind: "none" as const,
  audioExampleLabel: "",
};

function buildController(overrides: Partial<AlphabetHubController> = {}): AlphabetHubController {
  return {
    activeTab: "letters",
    setActiveTab: jest.fn(),
    activeFilter: "base",
    selectFilter: jest.fn(),
    sortOrder: "syriac",
    toggleSortOrder: jest.fn(),
    searchQuery: "",
    setSearchQuery: jest.fn(),
    showJoiningInfo: false,
    setShowJoiningInfo: jest.fn(),
    selectedLetter: null,
    setSelectedLetter: jest.fn(),
    allLetters: [sampleLetter],
    allVowels: [],
    vowelSummary: {
      suraytVowelCount: 7,
      suraytGroups: [],
      classicalVowels: [],
      phoneticGroups: [],
    },
    counts: { base: 22, variants: 9, rightOnly: 8, saved: 0 },
    visibleLetters: [sampleLetter],
    filterSegments: [{ key: "base", label: "Basis (22)" }],
    savedLetterIds: new Set<string>(),
    toggleSavedLetter: jest.fn(),
    openPractice: jest.fn(),
    openLetterWrite: jest.fn(),
    openVowelsTab: jest.fn(),
    goBack: jest.fn(),
    ...overrides,
  };
}

describe("AlphabetReferencePane (inline Naslag mode)", () => {
  beforeEach(() => {
    mockKeyboardSpacer.mockClear();
  });

  test("renders Letters/Klinkers switcher and practice button inside ScrollView with insideTabBar spacer", async () => {
    const ctrl = buildController();
    const { getByTestId, getByText } = await render(
      <AlphabetReferencePane ctrl={ctrl} showPracticeAction insideTabBar />
    );

    const scroll = getByTestId("alphabet-reference-scroll");
    const contentStyle = StyleSheet.flatten(scroll.props.contentContainerStyle);
    expect(contentStyle.paddingBottom).toBeGreaterThanOrEqual(24);
    expect(mockKeyboardSpacer).toHaveBeenCalledWith(
      expect.objectContaining({ insideTabBar: true })
    );

    expect(getByText("Letters (22)")).toBeTruthy();
    expect(getByText("Klinkers (7)")).toBeTruthy();

    const practiceBtn = getByTestId("alphabet-inline-practice-btn");
    expect(getByText("Oefen letters")).toBeTruthy();
    await fireEvent.press(practiceBtn);
    expect(ctrl.openPractice).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByText("Klinkers (7)"));
    expect(ctrl.setActiveTab).toHaveBeenCalledWith("vowels");
  });

  test("updates practice label to Oefen klinkers when activeTab is vowels", async () => {
    const ctrl = buildController({ activeTab: "vowels" });
    const { getByText, queryByTestId } = await render(
      <AlphabetReferencePane ctrl={ctrl} showPracticeAction insideTabBar />
    );

    expect(getByText("Oefen klinkers")).toBeTruthy();
    expect(queryByTestId("alphabet-letter-grid")).toBeNull();
  });
});
