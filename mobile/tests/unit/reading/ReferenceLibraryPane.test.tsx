import React from "react";
import { ScrollView, StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { ReferenceLibraryPane } from "../../../src/features/reading/components/ReferenceLibraryPane";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const mockPush = jest.fn();
let mockCompletedIds = new Set<string>();

jest.mock("lucide-react-native", () => ({
  BookOpen: () => null,
  CheckCircle2: () => null,
  ChevronRight: () => null,
  RotateCcw: () => null,
  Search: () => null,
  Volume2: () => null,
  X: () => null,
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect: () => undefined,
}));

jest.mock("../../../src/components/suryoye-ui/layout/KeyboardScrollSpacer", () => ({
  KeyboardScrollSpacer: () => null,
}));

jest.mock("../../../src/core/db/repositories", () => ({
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

    const surcofoSearch = getByLabelText("Zoek op grammaticaonderwerp...");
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
});
