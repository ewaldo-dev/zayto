import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { ScriptSpeakStage } from "../../../src/features/alphabet/components/ScriptSpeakStage";
import { ScriptSpeakPrompt } from "../../../src/features/alphabet/engine/scriptPronunciationMeta";
import { SilentSoundCheck } from "../../../src/features/alphabet/engine/scriptSpeakingSelector";

jest.mock("lucide-react-native", () => ({
  Check: () => null,
  CheckCircle2: () => null,
  Mic: () => null,
  Volume2: () => null,
  VolumeX: () => null,
  XCircle: () => null,
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

const mockPlayNative = jest.fn();
let mockHeaderState = { hasRecording: true, isRecording: false };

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
          ...mockHeaderState,
          playbackPhase: "idle",
          playNativeNormal: mockPlayNative,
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

const WAW_PROMPT: ScriptSpeakPrompt = {
  id: "speak_waw",
  targetItemId: "alpha_06_w",
  itemKind: "letter",
  sertoMain: "ܘ",
  letterNameNl: "Waw",
  soundDisplay: "w",
  articulationZoneNl: "Lippen",
  kinestheticCheckNl: "Rond je lippen lichtjes voor de w-klank.",
  phoneticMirrorNl: null,
  dutchContrastWarningNl: null,
  audioUrl: "https://example.com/waw.mp3",
  audioAltUrl: null,
  audioSourceKind: "letter_name",
  audioSourceLabelNl: "Zeg de klank na",
};

const WAW_SILENT_CHECK: SilentSoundCheck = {
  questionNl: "Stille check: welke klank hoort bij dit teken?",
  options: [
    { id: "opt_w", labelNl: "w (Waw)", isCorrect: true },
    { id: "opt_v", labelNl: "v (Bet)", isCorrect: false },
    { id: "opt_g", labelNl: "g (Gomal)", isCorrect: false },
  ],
};

const onCheckAnswered = jest.fn();

describe("ScriptSpeakStage reversible speaking toggle", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockHeaderState = { hasRecording: true, isRecording: false };
  });

  test("switches to silent fallback on cant-speak and returns to recorder on can-speak-again", async () => {
    const onMuteSpeakingSession = jest.fn();
    const onUnmuteSpeakingSession = jest.fn();

    const { getByText, queryByText } = await render(
      <ScriptSpeakStage
        onCheckAnswered={onCheckAnswered}
        prompt={WAW_PROMPT}
        silentMode={false}
        silentCheck={WAW_SILENT_CHECK}
        onComplete={jest.fn()}
        onMuteSpeakingSession={onMuteSpeakingSession}
        onUnmuteSpeakingSession={onUnmuteSpeakingSession}
      />
    );

    expect(getByText("RECORDER_ACTIVE")).toBeTruthy();

    await fireEvent.press(getByText("Kan nu niet spreken"));
    expect(onMuteSpeakingSession).toHaveBeenCalledTimes(1);
    expect(getByText("Stille klankcheck")).toBeTruthy();
    expect(getByText("Ik kan weer spreken")).toBeTruthy();
    expect(queryByText("RECORDER_ACTIVE")).toBeNull();

    await fireEvent.press(getByText("Ik kan weer spreken"));
    expect(onUnmuteSpeakingSession).toHaveBeenCalledTimes(1);
    expect(getByText("RECORDER_ACTIVE")).toBeTruthy();
    expect(queryByText("Stille klankcheck")).toBeNull();
  });

  test("clears local mute when parent transitions silentMode from true back to false", async () => {
    const onMuteSpeakingSession = jest.fn();

    const { getByText, queryByText, rerender } = await render(
      <ScriptSpeakStage
        onCheckAnswered={onCheckAnswered}
        prompt={WAW_PROMPT}
        silentMode={false}
        silentCheck={WAW_SILENT_CHECK}
        onComplete={jest.fn()}
        onMuteSpeakingSession={onMuteSpeakingSession}
      />
    );

    await fireEvent.press(getByText("Kan nu niet spreken"));
    await rerender(
      <ScriptSpeakStage
        onCheckAnswered={onCheckAnswered}
        prompt={WAW_PROMPT}
        silentMode={true}
        silentCheck={WAW_SILENT_CHECK}
        onComplete={jest.fn()}
        onMuteSpeakingSession={onMuteSpeakingSession}
      />
    );
    expect(getByText("Stille klankcheck")).toBeTruthy();

    await rerender(
      <ScriptSpeakStage
        onCheckAnswered={onCheckAnswered}
        prompt={WAW_PROMPT}
        silentMode={false}
        silentCheck={WAW_SILENT_CHECK}
        onComplete={jest.fn()}
        onMuteSpeakingSession={onMuteSpeakingSession}
      />
    );
    expect(getByText("RECORDER_ACTIVE")).toBeTruthy();
    expect(queryByText("Stille klankcheck")).toBeNull();
  });

  test("renders de-pilled momentum counter beside UITSPRAAK with a hairline divider", async () => {
    const { getByTestId, getByText } = await render(
      <ScriptSpeakStage
        onCheckAnswered={onCheckAnswered}
        prompt={WAW_PROMPT}
        silentMode={false}
        spokenCountThisRun={2}
        onComplete={jest.fn()}
        onMuteSpeakingSession={jest.fn()}
      />
    );

    const counter = getByText("2 klanken hardop");
    expect(counter).toBeTruthy();
    const counterStyle = StyleSheet.flatten(counter.props.style);
    expect(counterStyle.backgroundColor).toBeUndefined();

    const divider = getByTestId("script-speak-kicker-divider", { includeHiddenElements: true });
    const dividerStyle = StyleSheet.flatten(divider.props.style);
    expect(dividerStyle.width).toBe(1);
    expect(dividerStyle.height).toBe(12);
  });

  test("renders calm post-recording compactHeader without duplicate speaker trigger", async () => {
    const { getByTestId, queryByLabelText } = await render(
      <ScriptSpeakStage
        onCheckAnswered={onCheckAnswered}
        prompt={WAW_PROMPT}
        silentMode={false}
        onComplete={jest.fn()}
        onMuteSpeakingSession={jest.fn()}
      />
    );

    const compactHeader = getByTestId("script-speak-compact-header");
    expect(compactHeader).toBeTruthy();
    expect(compactHeader.props.accessibilityRole).toBeUndefined();
    expect(queryByLabelText("Speel voorbeeld uitspraak opnieuw af")).toBeNull();
  });

  test("triggers a single selection haptic on can-speak-again button press", async () => {
    const { triggerSelectionHaptic } = jest.requireMock("../../../src/core/utils/hapticsUtils");
    const { getByText } = await render(
      <ScriptSpeakStage
        onCheckAnswered={onCheckAnswered}
        prompt={WAW_PROMPT}
        silentMode={true}
        silentCheck={WAW_SILENT_CHECK}
        onComplete={jest.fn()}
        onMuteSpeakingSession={jest.fn()}
        onUnmuteSpeakingSession={jest.fn()}
      />
    );

    await fireEvent.press(getByText("Ik kan weer spreken"));
    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["plays the example", false, 1],
    ["stays silent while recording", true, 0],
  ])("tapping the letter %s", async (_label, isRecording, expectedCalls) => {
    mockHeaderState = { hasRecording: false, isRecording };
    const { getByLabelText } = await render(
      <ScriptSpeakStage
        onCheckAnswered={onCheckAnswered}
        prompt={WAW_PROMPT}
        silentMode={false}
        onComplete={jest.fn()}
        onMuteSpeakingSession={jest.fn()}
      />
    );

    await fireEvent.press(getByLabelText("Tik op het teken om te luisteren"));
    expect(mockPlayNative).toHaveBeenCalledTimes(expectedCalls);
  });
});
