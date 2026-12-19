import { fireEvent, render } from "@testing-library/react-native";
import { SpeakShadowStep } from "../../../src/components/exercises/SpeakShadowStep";
import { WordRow } from "../../../src/db/schema";
import { LessonOption } from "../../../src/engine/lessonSession";

jest.mock("lucide-react-native", () => ({
  Check: () => null,
  CheckCircle2: () => null,
  Mic: () => null,
  VolumeX: () => null,
  XCircle: () => null,
}));

jest.mock("expo-haptics", () => ({
  selectionAsync: jest.fn(),
}));

jest.mock("../../../src/components/exercises/ShadowRecorderControl", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { Pressable, Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    ShadowRecorderControl: ({
      cantSpeakLabelNl = "Kan nu niet spreken",
      onCantSpeakNow,
    }: {
      cantSpeakLabelNl?: string;
      onCantSpeakNow?: () => void;
    }) =>
      React.createElement(
        Pressable,
        { onPress: onCantSpeakNow },
        React.createElement(Text, null, "RECORDER_ACTIVE"),
        React.createElement(Text, null, cantSpeakLabelNl)
      ),
  };
});

const SAMPLE_WORD: WordRow = {
  id: "word_shlomo",
  lessonId: "lesson_01",
  sourceSection: "1.1",
  suraytLat: "Shlomo",
  suraytLatSearch: "shlomo",
  suraytSerto: "ܫܠܳܡܳܐ",
  suraytSertoUnvocalized: "ܫܠܡܐ",
  rootRadicals: null,
  partOfSpeech: "interjection",
  gender: null,
  pluralLat: null,
  pluralSerto: null,
  translationNl: "Hallo / Vrede",
  translationEn: "Hello / Peace",
  translationDe: "Hallo / Friede",
  audioUrl: "https://example.com/shlomo.mp3",
  audioAltUrl: null,
  audioVerified: 1,
  audioLocal: null,
  cefrLevel: "A1",
  category: "alledaags",
  priorityTier: 1,
};

const SILENT_OPTIONS: LessonOption[] = [
  { id: "opt_shlomo", wordId: "word_shlomo", labelPrimary: "Hallo / Vrede", isCorrect: true },
  { id: "opt_tawdi", wordId: "word_tawdi", labelPrimary: "Dank je wel", isCorrect: false },
];

describe("SpeakShadowStep reversible speaking toggle", () => {
  test("switches to silent check on cant-speak and returns to recorder on can-speak-again", async () => {
    const onMuteSpeakingSession = jest.fn();
    const onUnmuteSpeakingSession = jest.fn();

    const { getByText, queryByText } = await render(
      <SpeakShadowStep
        word={SAMPLE_WORD}
        silentOptions={SILENT_OPTIONS}
        silentMode={false}
        onComplete={jest.fn()}
        onMuteSpeakingSession={onMuteSpeakingSession}
        onUnmuteSpeakingSession={onUnmuteSpeakingSession}
      />
    );

    expect(getByText("RECORDER_ACTIVE")).toBeTruthy();

    await fireEvent.press(getByText("Kan nu niet spreken"));
    expect(onMuteSpeakingSession).toHaveBeenCalledTimes(1);
    expect(getByText("Stille check: wat betekent dit woord?")).toBeTruthy();
    expect(getByText("Ik kan weer spreken")).toBeTruthy();
    expect(queryByText("RECORDER_ACTIVE")).toBeNull();

    await fireEvent.press(getByText("Ik kan weer spreken"));
    expect(onUnmuteSpeakingSession).toHaveBeenCalledTimes(1);
    expect(getByText("RECORDER_ACTIVE")).toBeTruthy();
    expect(queryByText("Stille check: wat betekent dit woord?")).toBeNull();
  });

  test("clears local mute when parent transitions silentMode from true back to false", async () => {
    const onMuteSpeakingSession = jest.fn();

    const { getByText, queryByText, rerender } = await render(
      <SpeakShadowStep
        word={SAMPLE_WORD}
        silentOptions={SILENT_OPTIONS}
        silentMode={false}
        onComplete={jest.fn()}
        onMuteSpeakingSession={onMuteSpeakingSession}
      />
    );

    await fireEvent.press(getByText("Kan nu niet spreken"));
    await rerender(
      <SpeakShadowStep
        word={SAMPLE_WORD}
        silentOptions={SILENT_OPTIONS}
        silentMode={true}
        onComplete={jest.fn()}
        onMuteSpeakingSession={onMuteSpeakingSession}
      />
    );
    expect(getByText("Stille check: wat betekent dit woord?")).toBeTruthy();

    await rerender(
      <SpeakShadowStep
        word={SAMPLE_WORD}
        silentOptions={SILENT_OPTIONS}
        silentMode={false}
        onComplete={jest.fn()}
        onMuteSpeakingSession={onMuteSpeakingSession}
      />
    );
    expect(getByText("RECORDER_ACTIVE")).toBeTruthy();
    expect(queryByText("Stille check: wat betekent dit woord?")).toBeNull();
  });
});
