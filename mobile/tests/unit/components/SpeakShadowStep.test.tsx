import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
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

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

let mockHasRecording = false;

jest.mock("../../../src/components/exercises/ShadowRecorderControl", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { Pressable, Text, View } =
    jest.requireActual<typeof import("react-native")>("react-native");
  return {
    ShadowRecorderControl: ({
      cantSpeakLabelNl = "Kan nu niet spreken",
      onCantSpeakNow,
      renderHeader,
    }: {
      cantSpeakLabelNl?: string;
      onCantSpeakNow?: () => void;
      renderHeader?: (ctx: {
        hasRecording: boolean;
        isRecording: boolean;
        playbackPhase: "idle" | "native" | "user";
        playNativeNormal: () => void;
      }) => React.ReactNode;
    }) =>
      React.createElement(
        View,
        null,
        renderHeader?.({
          hasRecording: mockHasRecording,
          isRecording: false,
          playbackPhase: "idle",
          playNativeNormal: jest.fn(),
        }),
        React.createElement(
          Pressable,
          { onPress: onCantSpeakNow },
          React.createElement(Text, null, "RECORDER_ACTIVE"),
          React.createElement(Text, null, cantSpeakLabelNl)
        )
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
  category: "alledaags",
  priorityTier: 1,
};

const SILENT_OPTIONS: LessonOption[] = [
  { id: "opt_shlomo", wordId: "word_shlomo", labelPrimary: "Hallo / Vrede", isCorrect: true },
  { id: "opt_tawdi", wordId: "word_tawdi", labelPrimary: "Dank je wel", isCorrect: false },
];

const PHRASE_WORD: WordRow = {
  ...SAMPLE_WORD,
  id: "w_p03_haeiatayiyo_22fd5d",
  suraytLat: "Haṯe i aṯtayḏi yo",
  suraytLatSearch: "hate i attaydi yo",
  suraytSerto: "ܗܰܬ݂ܶܐ ܐܝ ܐܰܬ݂ܬܰܝܕ݂ܝ ܝܐ",
  suraytSertoUnvocalized: "ܗܬܐ ܐܝ ܐܬܬܝܕܝ ܝܐ",
  translationNl: "Dit is mijn vrouw.",
};

const onCheckAnswered = jest.fn();

describe("SpeakShadowStep reversible speaking toggle", () => {
  beforeEach(() => {
    mockHasRecording = false;
    jest.clearAllMocks();
  });

  test("switches to silent check on cant-speak and returns to recorder on can-speak-again", async () => {
    const onMuteSpeakingSession = jest.fn();
    const onUnmuteSpeakingSession = jest.fn();

    const { getByText, queryByText } = await render(
      <SpeakShadowStep
        onCheckAnswered={onCheckAnswered}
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
        onCheckAnswered={onCheckAnswered}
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
        onCheckAnswered={onCheckAnswered}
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
        onCheckAnswered={onCheckAnswered}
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

  test("triggers a single selection haptic on can-speak-again button press", async () => {
    const { triggerSelectionHaptic } = jest.requireMock("../../../src/core/utils/hapticsUtils");
    const { getByText } = await render(
      <SpeakShadowStep
        onCheckAnswered={onCheckAnswered}
        word={SAMPLE_WORD}
        silentOptions={SILENT_OPTIONS}
        silentMode={true}
        onComplete={jest.fn()}
        onUnmuteSpeakingSession={jest.fn()}
      />
    );

    await fireEvent.press(getByText("Ik kan weer spreken"));
    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);
  });

  test("keeps hero scale for short words and adapts scale with orphan guard for long phrases", async () => {
    const shortView = await render(
      <SpeakShadowStep
        word={SAMPLE_WORD}
        silentMode={false}
        onCheckAnswered={onCheckAnswered}
        onComplete={jest.fn()}
      />
    );
    const shortSerto = shortView.getByText("\u2009ܫܠܳܡܳܐ\u2009");
    expect(shortSerto.props.android_hyphenationFrequency).toBe("none");
    expect(shortSerto.props.textBreakStrategy).toBe("balanced");
    const shortStyle = Array.isArray(shortSerto.props.style)
      ? Object.assign({}, ...shortSerto.props.style)
      : shortSerto.props.style;
    expect(shortStyle.fontSize).toBe(Math.round(34 * 1.45));

    const phraseView = await render(
      <SpeakShadowStep
        word={PHRASE_WORD}
        silentMode={false}
        onCheckAnswered={onCheckAnswered}
        onComplete={jest.fn()}
      />
    );
    const phraseSerto = phraseView.getByText("\u2009ܗܰܬ݂ܶܐ ܐܝ ܐܰܬ݂ܬܰܝܕ݂ܝ\u00A0ܝܐ\u2009");
    const phraseLatin = phraseView.getByText("Haṯe i aṯtayḏi\u00A0yo");
    const phraseNl = phraseView.getByText("Dit is mijn\u00A0vrouw.");

    expect(phraseSerto.props.android_hyphenationFrequency).toBe("none");
    expect(phraseSerto.props.textBreakStrategy).toBe("balanced");
    expect(phraseLatin.props.android_hyphenationFrequency).toBe("none");
    expect(phraseNl.props.android_hyphenationFrequency).toBe("none");
    expect(phraseNl.props.textBreakStrategy).toBe("balanced");

    const phraseSertoStyle = Array.isArray(phraseSerto.props.style)
      ? Object.assign({}, ...phraseSerto.props.style)
      : phraseSerto.props.style;
    expect(phraseSertoStyle.fontSize).toBe(Math.round(27 * 1.45));
  });

  test("renders de-pilled momentum counter as inline secondary text", async () => {
    const { getByText } = await render(
      <SpeakShadowStep
        onCheckAnswered={onCheckAnswered}
        word={SAMPLE_WORD}
        silentMode={false}
        spokenCountThisRun={2}
        onComplete={jest.fn()}
      />
    );

    const counter = getByText("2 woorden hardop");
    const counterStyle = StyleSheet.flatten(counter.props.style);
    expect(counterStyle.backgroundColor).toBeUndefined();
    expect(counterStyle.borderRadius).toBeUndefined();
  });

  test("collapses into compact stacked header after recording with lg scale and orphan guard", async () => {
    mockHasRecording = true;
    const { getByTestId, getByText } = await render(
      <SpeakShadowStep
        word={PHRASE_WORD}
        silentMode={false}
        onCheckAnswered={onCheckAnswered}
        onComplete={jest.fn()}
      />
    );

    expect(getByTestId("speak-shadow-compact-header")).toBeTruthy();
    const compactSerto = getByText("\u2009ܗܰܬ݂ܶܐ ܐܝ ܐܰܬ݂ܬܰܝܕ݂ܝ\u00A0ܝܐ\u2009");
    const compactSertoStyle = Array.isArray(compactSerto.props.style)
      ? Object.assign({}, ...compactSerto.props.style)
      : compactSerto.props.style;
    expect(compactSertoStyle.fontSize).toBeLessThan(Math.round(27 * 1.45));
    expect(compactSerto.props.android_hyphenationFrequency).toBe("none");

    const compactNl = getByText("Dit is mijn\u00A0vrouw.");
    expect(compactNl.props.android_hyphenationFrequency).toBe("none");
    expect(compactNl.props.textBreakStrategy).toBe("balanced");
    expect(StyleSheet.flatten(compactNl.props.style).fontSize).toBe(13);
  });

  test("hides word translation spoiler when silent check has 2 or more options", async () => {
    const { getByText, queryByText } = await render(
      <SpeakShadowStep
        onCheckAnswered={onCheckAnswered}
        word={PHRASE_WORD}
        silentOptions={[
          { id: "opt_1", wordId: PHRASE_WORD.id, labelPrimary: "Keuze A", isCorrect: true },
          { id: "opt_2", wordId: "word_other", labelPrimary: "Keuze B", isCorrect: false },
        ]}
        silentMode={true}
        onComplete={jest.fn()}
      />
    );

    expect(getByText("Stille check: wat betekent dit woord?")).toBeTruthy();
    expect(queryByText("Dit is mijn vrouw.")).toBeNull();
    expect(queryByText("Dit is mijn\u00A0vrouw.")).toBeNull();
  });
});
