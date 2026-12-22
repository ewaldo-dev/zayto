import React from "react";
import { Pressable, StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { ChapterActionModal } from "../../../src/features/learning-path/components/ChapterActionModal";
import { LessonWithProgress } from "../../../src/core/db/repositories";
import { WordRow } from "../../../src/db/schema";
import { suraytAudio } from "../../../src/engine/audio";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("lucide-react-native", () => ({
  BookOpen: () => null,
  ClipboardCheck: () => null,
  PenTool: () => null,
  RefreshCw: () => null,
  Volume2: () => null,
  X: () => null,
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    playPronunciation: jest.fn(),
  },
}));

const mockPlayPronunciation = jest.mocked(suraytAudio.playPronunciation);

function makeChapter(overrides: Partial<LessonWithProgress> = {}): LessonWithProgress {
  return {
    id: "lesson_08_clock",
    slug: "clock",
    titleNl: "Klokkijken & dagdelen",
    titleSuraytLat: "Šoˁo",
    titleSuraytSerto: "ܫܳܥܳܐ",
    locationTheme: "dorp",
    cefrLevel: "A1",
    orderIndex: 8,
    coursePart: 3,
    sourceSection: "8",
    descriptionNl: "Tijden en dagdelen.",
    totalWords: 20,
    learnedWords: 20,
    masteredWords: 12,
    progressPercent: 100,
    examPassed: true,
    bestExamScore: 90,
    needsRemediation: false,
    hasAttemptedExam: true,
    chapterState: "passed",
    ...overrides,
  };
}

function makeWord(id: string, overrides: Partial<WordRow> = {}): WordRow {
  return {
    id,
    lessonId: "lesson_08_clock",
    sourceSection: "8",
    suraytLat: "adcaṣriye",
    suraytLatSearch: "adcasriye",
    suraytSerto: "ܐܰܕܥܰܨܪܺܝܶܐ",
    suraytSertoUnvocalized: "ܐܕܥܨܪܝܐ",
    rootRadicals: null,
    partOfSpeech: "adverb",
    gender: null,
    pluralLat: null,
    pluralSerto: null,
    translationNl: "vanavond",
    translationEn: "tonight",
    translationDe: "heute Abend",
    audioUrl: `https://example.com/${id}.mp3`,
    audioAltUrl: null,
    audioVerified: 1,
    audioLocal: null,
    cefrLevel: "A1",
    category: "alledaags",
    priorityTier: 2,
    ...overrides,
  };
}

describe("ChapterActionModal", () => {
  beforeEach(() => {
    mockPlayPronunciation.mockReset();
  });

  test("renders word list FlatList outside Pressable ancestors with scrollbar and nested scroll enabled", async () => {
    const words = [makeWord("w1"), makeWord("w2", { translationNl: "vannacht" })];
    const onClose = jest.fn();

    const { getByTestId, getByLabelText } = await render(
      <ChapterActionModal
        chapter={makeChapter()}
        wordListMode
        chapterWords={words}
        onClose={onClose}
        onRefresh={jest.fn()}
        onRetakeExam={jest.fn()}
        onOpenWordList={jest.fn()}
      />
    );

    const flatList = getByTestId("chapter-word-list");
    expect(flatList.props.showsVerticalScrollIndicator).toBe(true);
    expect(flatList.props.nestedScrollEnabled).toBe(true);

    let ancestor = flatList.parent;
    while (ancestor) {
      expect(ancestor.type).not.toBe(Pressable);
      ancestor = ancestor.parent;
    }

    await fireEvent.press(getByLabelText("Sluit venster"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("keeps close button constrained beside wrapping word list title and closes on press", async () => {
    const onClose = jest.fn();

    const { getByText, getByLabelText } = await render(
      <ChapterActionModal
        chapter={makeChapter()}
        wordListMode
        chapterWords={[makeWord("w1")]}
        onClose={onClose}
        onRefresh={jest.fn()}
        onRetakeExam={jest.fn()}
        onOpenWordList={jest.fn()}
      />
    );

    const title = getByText(/Woordenlijst:.*Klokkijken/);
    expect(StyleSheet.flatten(title.props.style).flex).toBe(1);

    const closeBtn = getByLabelText("Sluiten");
    expect(StyleSheet.flatten(closeBtn.props.style).flexShrink).toBe(0);

    await fireEvent.press(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("plays pronunciation when a word row audio button is pressed", async () => {
    const word = makeWord("w_evening", {
      suraytLat: "adcaṣriye",
      audioUrl: "https://example.com/evening.mp3",
    });

    const { getByLabelText } = await render(
      <ChapterActionModal
        chapter={makeChapter()}
        wordListMode
        chapterWords={[word]}
        onClose={jest.fn()}
        onRefresh={jest.fn()}
        onRetakeExam={jest.fn()}
        onOpenWordList={jest.fn()}
      />
    );

    await fireEvent.press(getByLabelText("Beluister adcaṣriye"));
    expect(mockPlayPronunciation).toHaveBeenCalledWith(
      "w_evening",
      "https://example.com/evening.mp3"
    );
  });

  test("omits alphabet shortcut on lesson_03_slomo when alphabetActionLabel is null", async () => {
    const { queryByText } = await render(
      <ChapterActionModal
        chapter={makeChapter({
          id: "lesson_03_slomo",
          orderIndex: 1,
          titleNl: "Hallo & bedankt",
        })}
        wordListMode={false}
        chapterWords={[]}
        alphabetActionLabel={null}
        alphabetActionSub={null}
        onClose={jest.fn()}
        onRefresh={jest.fn()}
        onRetakeExam={jest.fn()}
        onOpenWordList={jest.fn()}
      />
    );

    expect(queryByText(/letters & verbindingsvormen/i)).toBeNull();
    expect(queryByText(/klinkers & Zow'e/i)).toBeNull();
  });

  test("does not render a chapter grammar & culture button in action mode", async () => {
    const { queryByText, getByText } = await render(
      <ChapterActionModal
        chapter={makeChapter({
          id: "lesson_04_iqartho",
          orderIndex: 2,
          titleNl: "Familie",
        })}
        wordListMode={false}
        chapterWords={[]}
        onClose={jest.fn()}
        onRefresh={jest.fn()}
        onRetakeExam={jest.fn()}
        onOpenWordList={jest.fn()}
      />
    );

    expect(getByText("Woordenlijst van dit hoofdstuk")).toBeTruthy();
    expect(queryByText(/Grammatica & Cultuur/i)).toBeNull();
  });
});
