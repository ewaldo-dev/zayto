import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import type { DictionaryWordEntry } from "../../../src/core/db/repositories/WordRepository";
import { WordDetailModal } from "../../../src/features/dictionary/components/WordDetailModal";

jest.mock("lucide-react-native", () => ({
  ArrowLeft: () => null,
  BookText: () => null,
  ChevronDown: () => null,
  Layers: () => null,
  Volume2: () => null,
  X: () => null,
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 16, left: 0 }),
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    stop: jest.fn(),
    togglePronunciation: jest.fn(),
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

jest.mock("../../../src/features/dictionary/components/WordDetailChipSection", () => ({
  WordDetailChipSection: () => null,
}));

jest.mock("../../../src/features/dictionary/components/WordDetailExamplesCard", () => ({
  WordDetailExamplesCard: () => null,
}));

jest.mock("../../../src/features/dictionary/components/WordDetailMetaStrip", () => ({
  WordDetailMetaStrip: () => null,
}));

jest.mock("../../../src/features/dictionary/components/WordDetailPracticeBar", () => ({
  WordDetailPracticeBar: () => null,
}));

function makeEntry(id: string, translationNl: string): DictionaryWordEntry {
  return {
    word: {
      id,
      lessonId: "lesson_03_slomo",
      sourceSection: "1.3",
      suraytLat: "slomo",
      suraytLatSearch: "slomo",
      suraytSerto: "ܫܠܡܐ",
      suraytSertoUnvocalized: "ܫܠܡܐ",
      rootRadicals: null,
      partOfSpeech: "noun",
      gender: null,
      pluralLat: null,
      pluralSerto: null,
      translationNl,
      translationEn: "hello",
      translationDe: "hallo",
      audioUrl: null,
      audioAltUrl: null,
      audioVerified: 0,
      audioLocal: null,
      category: "alledaags",
      priorityTier: 1,
    },
    lessonTitleNl: "Begroeten",
    lessonOrderIndex: 1,
    lessons: [],
    learningState: "new",
    repetitions: 0,
    hasConjugations: false,
  };
}

describe("WordDetailModal", () => {
  test("updates hasMoreBelow across layout, contentSizeChange, and scroll and resets on entry change", async () => {
    const entryA = makeEntry("w_a", "Hallo");
    const entryB = makeEntry("w_b", "Vrede");
    const utils = await render(
      <WordDetailModal
        entry={entryA}
        context={null}
        onClose={jest.fn()}
        onOpenConjugations={jest.fn()}
        onSelectRelatedWord={jest.fn()}
      />
    );

    expect(utils.queryByTestId("word-detail-scroll-hint")).toBeNull();

    const scrollView = utils.getByTestId("word-detail-scroll");
    await fireEvent(scrollView, "layout", { nativeEvent: { layout: { height: 200 } } });
    await fireEvent(scrollView, "contentSizeChange", 320, 400);
    expect(utils.queryByTestId("word-detail-scroll-hint")).toBeTruthy();

    // Scroll within the 16dp bottom threshold -> hint hides
    await fireEvent.scroll(scrollView, { nativeEvent: { contentOffset: { y: 190 } } });
    expect(utils.queryByTestId("word-detail-scroll-hint")).toBeNull();

    // Scroll back up -> hint shows again
    await fireEvent.scroll(scrollView, { nativeEvent: { contentOffset: { y: 50 } } });
    expect(utils.queryByTestId("word-detail-scroll-hint")).toBeTruthy();

    // Switching word resets hasMoreBelow to false
    await utils.rerender(
      <WordDetailModal
        entry={entryB}
        context={null}
        onClose={jest.fn()}
        onOpenConjugations={jest.fn()}
        onSelectRelatedWord={jest.fn()}
      />
    );
    expect(utils.queryByTestId("word-detail-scroll-hint")).toBeNull();
  });
});
