import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { ReferenceLibraryPane } from "../../../src/features/reading/components/ReferenceLibraryPane";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const mockPush = jest.fn();
let mockCompletedIds = new Set<string>();
let mockParadigms = [
  {
    paradigm: {
      id: "par_zwn_i_past",
      kind: "verb" as const,
      nameNl: "kopen",
      root: "zwn",
      stem: "I",
      tense: "past" as const,
      noteNl: null,
      orderIndex: 1,
    },
    forms: [
      {
        paradigmId: "par_zwn_i_past",
        person: "1sg",
        suraytLat: "zwënli",
        suraytSerto: "ܙܘܷܢܠܝ",
        translationNl: "ik kocht",
        origin: "learner" as const,
        wordId: null,
        orderIndex: 1,
        audioUrl: null,
        audioAltUrl: null,
      },
    ],
  },
  {
    paradigm: {
      id: "par_adj_goed",
      kind: "adjective" as const,
      nameNl: "goed",
      root: null,
      stem: null,
      tense: null,
      noteNl: null,
      orderIndex: 2,
    },
    forms: [
      {
        paradigmId: "par_adj_goed",
        person: "m",
        suraytLat: "ṭawwo",
        suraytSerto: "ܛܰܘܘܐ",
        translationNl: "goed (m.)",
        origin: "source" as const,
        wordId: null,
        orderIndex: 1,
        audioUrl: null,
        audioAltUrl: null,
      },
    ],
  },
  {
    paradigm: {
      id: "par_color_oranje",
      kind: "color" as const,
      nameNl: "oranje",
      root: null,
      stem: null,
      tense: null,
      noteNl: null,
      orderIndex: 3,
    },
    forms: [
      {
        paradigmId: "par_color_oranje",
        person: "m",
        suraytLat: "burtuqoli",
        suraytSerto: "ܒܘܪܬܘܩܳܠܝ",
        translationNl: "oranje (m.)",
        origin: "learner" as const,
        wordId: null,
        orderIndex: 1,
        audioUrl: null,
        audioAltUrl: null,
      },
    ],
  },
];

jest.mock("lucide-react-native", () => ({
  ArrowLeft: () => null,
  BookOpen: () => null,
  CheckCircle2: () => null,
  ChevronDown: () => null,
  ChevronRight: () => null,
  ChevronUp: () => null,
  Mic: () => null,
  PenTool: () => null,
  Pin: () => null,
  RotateCcw: () => null,
  Search: () => null,
  Square: () => null,
  Volume2: () => null,
  X: () => null,
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    togglePronunciation: jest.fn(),
    stop: jest.fn(),
  },
}));

jest.mock("../../../src/engine/useAudioPlaybackState", () => ({
  useAudioPlaybackState: () => ({ activeItemId: null, status: "idle", errorItemId: null }),
  useAudioItemPlaybackStatus: () => "idle",
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect: () => undefined,
}));

jest.mock("../../../src/components/suryoye-ui/layout/KeyboardScrollSpacer", () => ({
  KeyboardScrollSpacer: () => null,
}));

jest.mock("../../../src/core/db/repositories", () => ({
  paradigmRepository: {
    hasParadigms: () => mockParadigms.length > 0,
    getAllParadigmsWithForms: () => mockParadigms,
    getTranslatedAudioSentences: () => [],
  },
  readingProgressRepository: {
    getCompletedReadingIds: () => mockCompletedIds,
    getAllReadingBookmarks: () => ({}),
  },
  studyContentRepository: {
    getAllReadingTexts: () => [
      {
        id: "story_1",
        orderIndex: 1,
        titleNl: "De boog en de vos",
        titleSuraytLat: "I tašciṯo di qašto w du taclo",
        titleSuraytSerto: "ܬܫܥܝܬܐ",
        paragraphs: [{ textLat: "Intro", textSerto: "ܬܫܥܝܬܐ", textNl: "Intro", audioUrl: null }],
        glossary: [],
      },
    ],
    getSurcofoSections: () => [
      {
        id: "sec_1",
        sourceSection: "1.1",
        titleNl: "Lidwoorden",
        summaryNl: "Overzicht van lidwoorden",
        blocks: { tables: [], subSections: [] },
      },
    ],
  },
}));

describe("ReferenceLibraryPane", () => {
  test("hides intro during active search, resets scroll on query/mode change (not mount), and clears via button", async () => {
    const scrollToSpy = jest.spyOn(ScrollView.prototype, "scrollTo").mockImplementation(() => {});

    const { getByLabelText, getByText, queryByText, rerender } = await render(
      <ReferenceLibraryPane mode="readings" />
    );

    expect(getByText(/Verhalen \(Qëryono\):/)).toBeTruthy();
    expect(scrollToSpy).not.toHaveBeenCalled();

    const searchInput = getByLabelText("Zoek een verhaal...");
    await fireEvent.changeText(searchInput, "rtyhgg");

    expect(queryByText(/Verhalen \(Qëryono\):/)).toBeNull();
    expect(getByText("Geen verhalen gevonden voor deze zoekterm.")).toBeTruthy();
    expect(getByText("Wis zoekopdracht")).toBeTruthy();
    expect(scrollToSpy).toHaveBeenCalledWith({ y: 0, animated: false });

    scrollToSpy.mockClear();
    await fireEvent.press(getByText("Wis zoekopdracht"));
    expect(getByText(/Verhalen \(Qëryono\):/)).toBeTruthy();
    expect(scrollToSpy).toHaveBeenCalledWith({ y: 0, animated: false });

    scrollToSpy.mockClear();
    await rerender(<ReferenceLibraryPane mode="surcofo" />);
    expect(scrollToSpy).toHaveBeenCalledWith({ y: 0, animated: false });

    scrollToSpy.mockRestore();
  });

  test("clears active searchQuery when switching mode and resets scroll once", async () => {
    const scrollToSpy = jest.spyOn(ScrollView.prototype, "scrollTo").mockImplementation(() => {});

    const { getByLabelText, queryByText, rerender } = await render(
      <ReferenceLibraryPane mode="readings" />
    );

    const readingSearch = getByLabelText("Zoek een verhaal...");
    await fireEvent.changeText(readingSearch, "rtyhgg");
    expect(queryByText("Geen verhalen gevonden voor deze zoekterm.")).toBeTruthy();

    scrollToSpy.mockClear();
    await rerender(<ReferenceLibraryPane mode="surcofo" />);

    const surcofoSearch = getByLabelText("Zoek op grammatica of rijtje...");
    expect(surcofoSearch.props.value).toBe("");
    expect(queryByText("Lidwoorden")).toBeTruthy();
    expect(queryByText("Geen grammaticaonderwerpen gevonden voor deze zoekterm.")).toBeNull();
    expect(scrollToSpy).toHaveBeenCalledTimes(1);
    expect(scrollToSpy).toHaveBeenCalledWith({ y: 0, animated: false });

    scrollToSpy.mockRestore();
  });

  test("clears pending scroll reset after 250ms when contentSizeChange does not fire", async () => {
    jest.useFakeTimers();
    const scrollToSpy = jest.spyOn(ScrollView.prototype, "scrollTo").mockImplementation(() => {});

    const { getByLabelText, getByTestId } = await render(<ReferenceLibraryPane mode="readings" />);
    const searchInput = getByLabelText("Zoek een verhaal...");
    const scrollView = getByTestId("reference-library-scroll");

    await fireEvent.changeText(searchInput, "eerste_geen_resultaat");
    expect(scrollToSpy).toHaveBeenCalledTimes(1);

    scrollToSpy.mockClear();
    jest.advanceTimersByTime(260);
    await fireEvent(scrollView, "contentSizeChange", 320, 400);
    expect(scrollToSpy).not.toHaveBeenCalled();

    scrollToSpy.mockRestore();
    jest.useRealTimers();
  });

  test("opens stories and grammar topics with one haptic and accents a read story", async () => {
    mockCompletedIds = new Set(["story_1"]);
    useAppStore.setState({ themeMode: "light" });
    const selectionSpy = jest.mocked(Haptics.selectionAsync);
    selectionSpy.mockClear();
    mockPush.mockClear();

    const { getByRole, getByText, rerender } = await render(
      <ReferenceLibraryPane mode="readings" />
    );

    const storyCard = getByRole("button", { name: /De boog en de vos/ });
    expect(StyleSheet.flatten(storyCard.props.style).borderColor).toBe(
      buildSuryoyeTheme("light").oliveIndicator
    );

    await fireEvent.press(getByText("De boog en de vos"));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/reading/[id]",
      params: { id: "story_1" },
    });
    expect(selectionSpy).toHaveBeenCalledTimes(1);

    await rerender(<ReferenceLibraryPane mode="surcofo" />);
    await fireEvent.press(getByText("Lidwoorden"));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/surcofo/[id]",
      params: { id: "sec_1" },
    });
    expect(selectionSpy).toHaveBeenCalledTimes(2);

    mockCompletedIds = new Set();
  });

  test("shows 3 Rijtjes categories in surcofo mode, searches paradigm forms, and hides section when empty", async () => {
    const selectionSpy = jest.mocked(Haptics.selectionAsync);
    selectionSpy.mockClear();
    mockPush.mockClear();

    const { getByText, getByLabelText, queryByText, rerender } = await render(
      <ReferenceLibraryPane mode="surcofo" />
    );

    expect(getByText("Rijtjes")).toBeTruthy();
    expect(getByText("Werkwoorden")).toBeTruthy();
    expect(getByText("Bijvoeglijke naamwoorden")).toBeTruthy();
    expect(getByText("Overige woorden")).toBeTruthy();

    await fireEvent.press(getByText("Werkwoorden"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/paradigms/[group]",
      params: { group: "verbs" },
    });
    expect(selectionSpy).toHaveBeenCalledTimes(1);

    // Search finds paradigm forms even when no grammar section matches
    const searchInput = getByLabelText("Zoek op grammatica of rijtje...");
    await fireEvent.changeText(searchInput, "zwenli");
    expect(queryByText("Geen grammaticaonderwerpen gevonden voor deze zoekterm.")).toBeNull();
    expect(getByText("kopen")).toBeTruthy();

    // Tapping a matched paradigm opens ParadigmModal and supports Schrijf navigation
    await fireEvent.press(getByText("kopen"));
    expect(getByText("ik kocht")).toBeTruthy();
    await fireEvent.press(getByLabelText("Schrijf zwënli"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/dictionary/write",
      params: { paradigmId: "par_zwn_i_past", person: "1sg" },
    });

    // Empty paradigms table hides the Rijtjes section cleanly
    const saved = mockParadigms;
    mockParadigms = [];
    await rerender(<ReferenceLibraryPane mode="readings" />);
    await rerender(<ReferenceLibraryPane mode="surcofo" />);
    expect(queryByText("Rijtjes")).toBeNull();
    mockParadigms = saved;
  });

  test("closes ParadigmModal immediately when isActive flips to false", async () => {
    const { getByText, getByLabelText, queryByText, rerender } = await render(
      <ReferenceLibraryPane mode="surcofo" isActive />
    );

    await fireEvent.changeText(getByLabelText("Zoek op grammatica of rijtje..."), "zwenli");
    await fireEvent.press(getByText("kopen"));
    expect(getByText("ik kocht")).toBeTruthy();

    await rerender(<ReferenceLibraryPane mode="surcofo" isActive={false} />);
    expect(queryByText("ik kocht")).toBeNull();

    // Returning to active keeps the closed modal closed
    await rerender(<ReferenceLibraryPane mode="surcofo" isActive />);
    expect(queryByText("ik kocht")).toBeNull();
  });
});
