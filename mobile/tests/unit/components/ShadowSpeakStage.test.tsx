import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";
import {
  ShadowSpeakStage,
  ShadowSpeakStageProps,
  ShadowSpeakStageSilentCheck,
} from "../../../src/components/exercises/ShadowSpeakStage";
import {
  triggerImpactHaptic,
  triggerNotificationHaptic,
  triggerSelectionHaptic,
} from "../../../src/core/utils/hapticsUtils";
import { playCue } from "../../../src/engine/feedbackSounds";
import { useAnswerFeedback } from "../../../src/hooks/useAnswerFeedback";
import { ShadowPrompt } from "../../../src/features/quiz/model/shadowPrompt";

jest.mock("lucide-react-native", () => ({
  Check: () => null,
  CheckCircle2: () => null,
  Mic: () => null,
  VolumeX: () => null,
  XCircle: () => null,
}));

jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));
jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

jest.mock("../../../src/components/exercises/ShadowRecorderControl", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const {
    Pressable,
    Text: RNText,
    View,
  } = jest.requireActual<typeof import("react-native")>("react-native");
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
          hasRecording: false,
          isRecording: false,
          playbackPhase: "idle",
          playNativeNormal: jest.fn(),
        }),
        React.createElement(
          Pressable,
          { onPress: onCantSpeakNow },
          React.createElement(RNText, null, "RECORDER_ACTIVE"),
          React.createElement(RNText, null, cantSpeakLabelNl)
        )
      ),
  };
});

const PROMPT_A: ShadowPrompt = {
  id: "prompt_a",
  audioUrl: "https://example.com/a.mp3",
  audioAltUrl: null,
  minRecordMs: 700,
};

const PROMPT_B: ShadowPrompt = {
  id: "prompt_b",
  audioUrl: "https://example.com/b.mp3",
  audioAltUrl: null,
  minRecordMs: 700,
};

const SILENT_CHECK: ShadowSpeakStageSilentCheck = {
  questionNl: "Stille check: kies de juiste betekenis",
  options: [
    { id: "opt_1", label: "Optie een", isCorrect: true },
    { id: "opt_2", label: "Optie twee", isCorrect: false },
  ],
};

/** The session owns the run of answers, as in a lesson. */
function StageInSession(props: Omit<ShadowSpeakStageProps, "onCheckAnswered">) {
  const { answered } = useAnswerFeedback();
  return <ShadowSpeakStage {...props} onCheckAnswered={answered} />;
}

describe("ShadowSpeakStage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("resets localMuted and selectedCheckId when prompt.id changes without remounting", async () => {
    const { getByText, queryByText, rerender } = await render(
      <StageInSession
        prompt={PROMPT_A}
        silentMode={false}
        silentCheck={SILENT_CHECK}
        momentumUnitSingularNl="woord"
        momentumUnitPluralNl="woorden"
        renderStimulusHeader={() => <Text>STIMULUS_HEADER</Text>}
        renderQuietHeader={() => <Text>QUIET_HEADER</Text>}
        onComplete={jest.fn()}
      />
    );

    await fireEvent.press(getByText("Kan nu niet spreken"));
    expect(getByText("Stille check: kies de juiste betekenis")).toBeTruthy();

    await fireEvent.press(getByText("Optie een"));
    await rerender(
      <StageInSession
        prompt={PROMPT_B}
        silentMode={false}
        silentCheck={SILENT_CHECK}
        momentumUnitSingularNl="woord"
        momentumUnitPluralNl="woorden"
        renderStimulusHeader={() => <Text>STIMULUS_HEADER</Text>}
        renderQuietHeader={() => <Text>QUIET_HEADER</Text>}
        onComplete={jest.fn()}
      />
    );

    expect(getByText("RECORDER_ACTIVE")).toBeTruthy();
    expect(queryByText("Stille check: kies de juiste betekenis")).toBeNull();
  });

  test("clears localMuted and selectedCheckId when silentMode transitions true -> false", async () => {
    const onComplete = jest.fn();
    const { getByText, getByRole, queryByText, rerender } = await render(
      <StageInSession
        prompt={PROMPT_A}
        silentMode={true}
        silentCheck={SILENT_CHECK}
        momentumUnitSingularNl="klank"
        momentumUnitPluralNl="klanken"
        renderStimulusHeader={() => <Text>STIMULUS_HEADER</Text>}
        renderQuietHeader={() => <Text>QUIET_HEADER</Text>}
        onComplete={onComplete}
        onUnmuteSpeakingSession={jest.fn()}
      />
    );

    await fireEvent.press(getByText("Optie een"));
    expect(
      getByRole("button", { name: "Bewaar voor later" }).props.accessibilityState.disabled
    ).toBe(false);

    await rerender(
      <StageInSession
        prompt={PROMPT_A}
        silentMode={false}
        silentCheck={SILENT_CHECK}
        momentumUnitSingularNl="klank"
        momentumUnitPluralNl="klanken"
        renderStimulusHeader={() => <Text>STIMULUS_HEADER</Text>}
        renderQuietHeader={() => <Text>QUIET_HEADER</Text>}
        onComplete={onComplete}
        onUnmuteSpeakingSession={jest.fn()}
      />
    );
    expect(getByText("RECORDER_ACTIVE")).toBeTruthy();
    expect(queryByText("Stille check: kies de juiste betekenis")).toBeNull();

    // Returning to silentMode=true shows a freshly reset (unanswered) silent check.
    await rerender(
      <StageInSession
        prompt={PROMPT_A}
        silentMode={true}
        silentCheck={SILENT_CHECK}
        momentumUnitSingularNl="klank"
        momentumUnitPluralNl="klanken"
        renderStimulusHeader={() => <Text>STIMULUS_HEADER</Text>}
        renderQuietHeader={() => <Text>QUIET_HEADER</Text>}
        onComplete={onComplete}
        onUnmuteSpeakingSession={jest.fn()}
      />
    );
    expect(
      getByRole("button", { name: "Bewaar voor later" }).props.accessibilityState.disabled
    ).toBe(true);
  });

  test("gates save button on silent check answer and falls back to body when < 2 options", async () => {
    const onComplete = jest.fn();
    const { getByText, getByRole, rerender } = await render(
      <StageInSession
        prompt={PROMPT_A}
        silentMode={true}
        silentCheck={SILENT_CHECK}
        momentumUnitSingularNl="woord"
        momentumUnitPluralNl="woorden"
        renderStimulusHeader={() => <Text>STIMULUS_HEADER</Text>}
        renderQuietHeader={() => <Text>QUIET_HEADER</Text>}
        quietFallbackBody={<Text>FALLBACK_BODY</Text>}
        onComplete={onComplete}
      />
    );

    expect(
      getByRole("button", { name: "Bewaar voor later" }).props.accessibilityState.disabled
    ).toBe(true);

    await fireEvent.press(getByText("Optie twee"));
    await fireEvent.press(getByText("Bewaar voor later"));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith("deferred");

    await rerender(
      <StageInSession
        prompt={PROMPT_A}
        silentMode={true}
        silentCheck={{ questionNl: "Te weinig", options: [SILENT_CHECK.options[0]] }}
        momentumUnitSingularNl="woord"
        momentumUnitPluralNl="woorden"
        renderStimulusHeader={() => <Text>STIMULUS_HEADER</Text>}
        renderQuietHeader={() => <Text>QUIET_HEADER</Text>}
        quietFallbackBody={<Text>FALLBACK_BODY</Text>}
        onComplete={onComplete}
      />
    );
    expect(getByText("FALLBACK_BODY")).toBeTruthy();
    expect(
      getByRole("button", { name: "Bewaar voor later" }).props.accessibilityState.disabled
    ).toBe(false);
  });

  test.each([
    ["Optie een", "correct-1", [["success"]], []],
    ["Optie twee", "wrong", [], [["light"]]],
  ])("the silent check on %s gives %s and one haptic", async (label, cue, success, light) => {
    const onComplete = jest.fn();
    const { getByText } = await render(
      <StageInSession
        prompt={PROMPT_A}
        silentMode={false}
        silentCheck={SILENT_CHECK}
        momentumUnitSingularNl="woord"
        momentumUnitPluralNl="woorden"
        renderStimulusHeader={() => <Text>STIMULUS_HEADER</Text>}
        renderQuietHeader={() => <Text>QUIET_HEADER</Text>}
        onComplete={onComplete}
      />
    );
    await fireEvent.press(getByText("Kan nu niet spreken"));
    expect(playCue).not.toHaveBeenCalled();
    jest.mocked(triggerSelectionHaptic).mockClear();

    await fireEvent.press(getByText(label));
    await fireEvent.press(getByText("Optie een"));
    expect(jest.mocked(playCue).mock.calls).toEqual([[cue]]);
    expect(jest.mocked(triggerNotificationHaptic).mock.calls).toEqual(success);
    expect(jest.mocked(triggerImpactHaptic).mock.calls).toEqual(light);
    expect(triggerSelectionHaptic).not.toHaveBeenCalled();

    await fireEvent.press(getByText("Bewaar voor later"));
    expect(onComplete).toHaveBeenCalledWith("deferred");
    expect(playCue).toHaveBeenCalledTimes(1);
  });

  test("silent checks of several steps climb in one run", async () => {
    const stage = (index: number) => (
      <StageInSession
        prompt={{ ...PROMPT_A, id: `prompt_${index}` }}
        silentMode
        silentCheck={SILENT_CHECK}
        momentumUnitSingularNl="woord"
        momentumUnitPluralNl="woorden"
        renderStimulusHeader={() => null}
        renderQuietHeader={() => null}
        onComplete={jest.fn()}
      />
    );
    const { getByText, rerender } = await render(stage(0));
    for (const [index, label] of ["Optie een", "Optie een", "Optie een", "Optie twee"].entries()) {
      await rerender(stage(index));
      await fireEvent.press(getByText(label));
    }
    expect(jest.mocked(playCue).mock.calls.flat()).toEqual([
      "correct-1",
      "correct-1",
      "correct-2",
      "wrong",
    ]);
  });

  test("guards unmute button and fires a single selection haptic on return to speaking", async () => {
    const onUnmute = jest.fn();
    const { queryByText, getByText, rerender } = await render(
      <StageInSession
        prompt={PROMPT_A}
        silentMode={true}
        momentumUnitSingularNl="woord"
        momentumUnitPluralNl="woorden"
        renderStimulusHeader={() => <Text>STIMULUS_HEADER</Text>}
        renderQuietHeader={() => <Text>QUIET_HEADER</Text>}
        onComplete={jest.fn()}
      />
    );

    // Hidden when externally silenced with no unmute handler.
    expect(queryByText("Ik kan weer spreken")).toBeNull();

    await rerender(
      <StageInSession
        prompt={PROMPT_A}
        silentMode={true}
        momentumUnitSingularNl="woord"
        momentumUnitPluralNl="woorden"
        renderStimulusHeader={() => <Text>STIMULUS_HEADER</Text>}
        renderQuietHeader={() => <Text>QUIET_HEADER</Text>}
        onComplete={jest.fn()}
        onUnmuteSpeakingSession={onUnmute}
      />
    );
    await fireEvent.press(getByText("Ik kan weer spreken"));
    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);
    expect(onUnmute).toHaveBeenCalledTimes(1);
  });

  test("formats singular/plural momentum counter with optional kicker and divider", async () => {
    const { getByText, getByTestId, rerender } = await render(
      <StageInSession
        prompt={PROMPT_A}
        silentMode={false}
        spokenCountThisRun={1}
        momentumUnitSingularNl="klank"
        momentumUnitPluralNl="klanken"
        kickerLabelNl="UITSPRAAK"
        kickerDividerTestID="test-divider"
        renderStimulusHeader={() => <Text>STIMULUS_HEADER</Text>}
        renderQuietHeader={() => <Text>QUIET_HEADER</Text>}
        onComplete={jest.fn()}
      />
    );

    expect(getByText("UITSPRAAK")).toBeTruthy();
    expect(getByText("1 klank hardop")).toBeTruthy();
    const divider = getByTestId("test-divider", { includeHiddenElements: true });
    expect(StyleSheet.flatten(divider.props.style).width).toBe(1);

    await rerender(
      <StageInSession
        prompt={PROMPT_A}
        silentMode={false}
        spokenCountThisRun={2}
        momentumUnitSingularNl="woord"
        momentumUnitPluralNl="woorden"
        renderStimulusHeader={() => <Text>STIMULUS_HEADER</Text>}
        renderQuietHeader={() => <Text>QUIET_HEADER</Text>}
        onComplete={jest.fn()}
      />
    );
    expect(getByText("2 woorden hardop")).toBeTruthy();
  });
});
