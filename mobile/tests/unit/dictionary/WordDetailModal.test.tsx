import React from "react";
import { StyleSheet } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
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

jest.mock("../../../src/features/dictionary/components/WordDetailLinkedWords", () => ({
  WordDetailLinkedWords: () => null,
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
  test("uses layout-stable ScrollOverflowHint with hysteresis, constant paddingBottom, and equal-height reset", async () => {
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

    const flush = async (entry: DictionaryWordEntry) => {
      await utils.rerender(
        <WordDetailModal
          entry={entry}
          context={null}
          onClose={jest.fn()}
          onOpenConjugations={jest.fn()}
          onSelectRelatedWord={jest.fn()}
        />
      );
    };

    const getHintOpacity = () =>
      StyleSheet.flatten(
        utils.getByTestId("word-detail-scroll-hint", { includeHiddenElements: true }).props.style
      ).opacity;
    const getPaddingBottom = () =>
      StyleSheet.flatten(utils.getByTestId("word-detail-scroll").props.contentContainerStyle)
        .paddingBottom;

    const initialPaddingBottom = getPaddingBottom();
    expect(getHintOpacity()).toBe(0);

    const scrollView = utils.getByTestId("word-detail-scroll");
    await fireEvent(scrollView, "layout", { nativeEvent: { layout: { height: 200 } } });
    await fireEvent(scrollView, "contentSizeChange", 320, 400);
    await flush(entryA);
    expect(getHintOpacity()).toBe(1);
    expect(getPaddingBottom()).toBe(initialPaddingBottom);

    // Scroll within 12dp bottom hide threshold -> hint fades out, paddingBottom unchanged
    await fireEvent.scroll(scrollView, { nativeEvent: { contentOffset: { y: 190 } } });
    await flush(entryA);
    expect(getHintOpacity()).toBe(0);
    expect(getPaddingBottom()).toBe(initialPaddingBottom);

    // Small bounce into deadband (distance = 20dp, between 12 and 32) -> stays hidden
    await fireEvent.scroll(scrollView, { nativeEvent: { contentOffset: { y: 180 } } });
    await flush(entryA);
    expect(getHintOpacity()).toBe(0);

    // Scroll further up (distance >= 32dp) -> hint fades back in
    await fireEvent.scroll(scrollView, { nativeEvent: { contentOffset: { y: 150 } } });
    await flush(entryA);
    expect(getHintOpacity()).toBe(1);

    // Scroll to bottom again before switching to equal-height entry B
    await fireEvent.scroll(scrollView, { nativeEvent: { contentOffset: { y: 195 } } });
    await flush(entryA);
    expect(getHintOpacity()).toBe(0);

    // Switching word resets scrollOffsetY to 0 without clearing contentHeight (recomputed on next frame)
    await flush(entryB);
    await act(async () => {
      await new Promise<void>((resolve) => setTimeout(resolve, 32));
    });
    await flush(entryB);
    expect(getHintOpacity()).toBe(1);
    expect(getPaddingBottom()).toBe(initialPaddingBottom);
  });
});

test.each([
  ["new", 0, "Nieuw"],
  ["learning", 1, "Aan het oefenen (1x goed)"],
  ["review", 3, "In opbouw (3x goed)"],
  ["almost_mastered", 5, "Bijna beheerst (5x goed)"],
  ["mastered", 8, "Beheerst (8x goed)"],
])("names the %s step like the progress screen", async (learningState, repetitions, label) => {
  const entry = { ...makeEntry("w_1", "hallo"), learningState, repetitions };
  const screen = await render(
    <WordDetailModal
      entry={entry as DictionaryWordEntry}
      context={null}
      onClose={jest.fn()}
      onOpenConjugations={jest.fn()}
      onSelectRelatedWord={jest.fn()}
    />
  );
  expect(screen.getByText(label)).toBeTruthy();
});

test("shows 'Alle vormen' when hasParadigms is true and omits audio label for silent words", async () => {
  const onOpenConjugations = jest.fn();
  const entry = {
    ...makeEntry("w_abici", "ze wilden"),
    hasParadigms: true,
    hasConjugations: false,
  };
  const { getByText, queryByText } = await render(
    <WordDetailModal
      entry={entry}
      context={null}
      onClose={jest.fn()}
      onOpenConjugations={onOpenConjugations}
      onSelectRelatedWord={jest.fn()}
    />
  );

  expect(queryByText(/geen opname/i)).toBeNull();
  await fireEvent.press(getByText("Alle vormen"));
  expect(onOpenConjugations).toHaveBeenCalledWith(entry.word);
});
