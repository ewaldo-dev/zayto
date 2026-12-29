import { fireEvent, render } from "@testing-library/react-native";
import { PREFERENCE_PAUSED_STATUS_NL } from "../../../src/core/config/learningPreferencesCopy";
import { ScriptLessonBriefingView } from "../../../src/features/alphabet/components/ScriptLessonBriefingView";
import {
  SCRIPT_LESSONS,
  ScriptIntroCard,
} from "../../../src/features/alphabet/engine/scriptCurriculum";

jest.mock("lucide-react-native", () => ({
  ArrowRight: () => null,
  Check: () => null,
  ChevronDown: () => null,
  Clock: () => null,
  Layers: () => null,
  Mic: () => null,
  MicOff: () => null,
  SlidersHorizontal: () => null,
  Volume2: () => null,
  VolumeX: () => null,
  X: () => null,
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const SAMPLE_LESSON = SCRIPT_LESSONS[0];

const SAMPLE_CARDS: ScriptIntroCard[] = [
  {
    id: "alpha_01_a",
    orderSyriac: 1,
    sertoMain: "ܐ",
    titleNl: "Olaf",
    soundDisplay: "a",
    acrophonicParts: null,
    focusReminderNl: null,
    audioUrl: null,
    audioAltUrl: null,
    audioLabelNl: null,
    visualShapeCueNl: null,
    phoneticMirrorNl: null,
    contrastHint: null,
  },
  {
    id: "alpha_02_b",
    orderSyriac: 2,
    sertoMain: "ܒ",
    titleNl: "Bet",
    soundDisplay: "b",
    acrophonicParts: null,
    focusReminderNl: null,
    audioUrl: null,
    audioAltUrl: null,
    audioLabelNl: null,
    visualShapeCueNl: null,
    phoneticMirrorNl: null,
    contrastHint: null,
  },
];

describe("ScriptLessonBriefingView", () => {
  test("renders calm single-screen defaults without inline preference cards", async () => {
    const onStart = jest.fn();
    const { getByText, queryByText } = await render(
      <ScriptLessonBriefingView
        lesson={SAMPLE_LESSON}
        introCards={SAMPLE_CARDS}
        autoPlayAudio
        speakingMode="all"
        totalTargetCount={7}
        hasSpeakingSupport
        onToggleSilent={jest.fn()}
        onToggleAutoPlay={jest.fn()}
        onSelectSpeakingMode={jest.fn()}
        onStart={onStart}
      />
    );

    expect(getByText(SAMPLE_LESSON.dashboardTitleNl)).toBeTruthy();
    expect(getByText("TEKENS IN DEZE LES")).toBeTruthy();
    expect(getByText("Geluid en meespreken staan aan")).toBeTruthy();
    expect(getByText("Aanpassen")).toBeTruthy();
    expect(getByText("Start les")).toBeTruthy();

    // Heavy preference controls stay tucked inside the Aanpassen sheet until opened
    expect(queryByText("Lesinstellingen")).toBeNull();
    expect(queryByText("Alle tekens")).toBeNull();

    await fireEvent.press(getByText("Start les"));
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  test("opens settings sheet on Aanpassen and updates audio and speaking modes", async () => {
    const onToggleAutoPlay = jest.fn();
    const onSelectSpeakingMode = jest.fn();

    const { getByText } = await render(
      <ScriptLessonBriefingView
        lesson={SAMPLE_LESSON}
        introCards={SAMPLE_CARDS}
        autoPlayAudio
        speakingMode="all"
        totalTargetCount={7}
        hasSpeakingSupport
        onToggleSilent={jest.fn()}
        onToggleAutoPlay={onToggleAutoPlay}
        onSelectSpeakingMode={onSelectSpeakingMode}
        onStart={jest.fn()}
      />
    );

    await fireEvent.press(getByText("Aanpassen"));
    expect(getByText("Lesinstellingen")).toBeTruthy();
    expect(getByText("Geluid speelt automatisch af")).toBeTruthy();
    expect(getByText("Alle tekens")).toBeTruthy();
    expect(getByText("Focus")).toBeTruthy();
    expect(getByText("Niet meespreken")).toBeTruthy();

    await fireEvent.press(getByText("Geluid speelt automatisch af"));
    expect(onToggleAutoPlay).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByText("Focus"));
    expect(onSelectSpeakingMode).toHaveBeenCalledWith("focus");

    await fireEvent.press(getByText("Niet meespreken"));
    expect(onSelectSpeakingMode).toHaveBeenCalledWith("silent");
  });

  test("disables audio and speaking settings while Stil oefenen is active", async () => {
    const onToggleSilent = jest.fn();
    const onToggleAutoPlay = jest.fn();
    const onSelectSpeakingMode = jest.fn();

    const renderBriefing = (silentMode: boolean) => (
      <ScriptLessonBriefingView
        lesson={SAMPLE_LESSON}
        introCards={SAMPLE_CARDS}
        silentMode={silentMode}
        autoPlayAudio
        speakingMode="all"
        totalTargetCount={7}
        hasSpeakingSupport
        onToggleSilent={onToggleSilent}
        onToggleAutoPlay={onToggleAutoPlay}
        onSelectSpeakingMode={onSelectSpeakingMode}
        onStart={jest.fn()}
      />
    );

    const { getByText, getByLabelText, getAllByRole, queryByText, rerender } = await render(
      renderBriefing(true)
    );

    await fireEvent.press(getByText("Aanpassen"));
    expect(getByText(PREFERENCE_PAUSED_STATUS_NL)).toBeTruthy();
    expect(PREFERENCE_PAUSED_STATUS_NL).toBe("Gepauzeerd door stil oefenen");

    const silentSwitch = getByLabelText("Stil oefenen");
    expect(silentSwitch.props.accessibilityState).toEqual({
      checked: true,
      disabled: false,
    });
    await fireEvent.press(silentSwitch);
    expect(onToggleSilent).toHaveBeenCalledTimes(1);

    const switches = getAllByRole("switch");
    expect(switches).toHaveLength(2);
    const pausedAudioSwitch = switches.find(
      (node) => node.props.accessibilityLabel !== "Stil oefenen"
    );
    expect(pausedAudioSwitch?.props.accessibilityState).toEqual({
      checked: true,
      disabled: true,
    });
    expect(getAllByRole("radio").every((node) => node.props.accessibilityState.disabled)).toBe(
      true
    );

    await fireEvent.press(getByText("Geluid speelt automatisch af"));
    await fireEvent.press(getByText("Focus"));
    expect(onToggleAutoPlay).not.toHaveBeenCalled();
    expect(onSelectSpeakingMode).not.toHaveBeenCalled();

    await rerender(renderBriefing(false));
    expect(queryByText(PREFERENCE_PAUSED_STATUS_NL)).toBeNull();

    const enabledSwitch = getByLabelText("Stil oefenen");
    expect(enabledSwitch.props.accessibilityState).toEqual({
      checked: false,
      disabled: false,
    });
    await fireEvent.press(enabledSwitch);
    expect(onToggleSilent).toHaveBeenCalledTimes(2);

    const enabledSwitches = getAllByRole("switch");
    const enabledAudioSwitch = enabledSwitches.find(
      (node) => node.props.accessibilityLabel !== "Stil oefenen"
    );
    expect(enabledAudioSwitch?.props.accessibilityState).toEqual({
      checked: true,
      disabled: false,
    });
    expect(getAllByRole("radio").some((node) => node.props.accessibilityState.disabled)).toBe(
      false
    );

    await fireEvent.press(getByText("Geluid speelt automatisch af"));
    expect(onToggleAutoPlay).toHaveBeenCalledTimes(1);
    await fireEvent.press(getByText("Focus"));
    expect(onSelectSpeakingMode).toHaveBeenCalledWith("focus");
  });

  test("reflects silentMode and focus speakingMode in the concise status summary", async () => {
    const { getByText, rerender } = await render(
      <ScriptLessonBriefingView
        lesson={SAMPLE_LESSON}
        introCards={SAMPLE_CARDS}
        silentMode={false}
        autoPlayAudio
        speakingMode="focus"
        totalTargetCount={7}
        hasSpeakingSupport
        onToggleSilent={jest.fn()}
        onToggleAutoPlay={jest.fn()}
        onSelectSpeakingMode={jest.fn()}
        onStart={jest.fn()}
      />
    );

    expect(getByText("Geluid aan, focus op 3 klanken")).toBeTruthy();

    await rerender(
      <ScriptLessonBriefingView
        lesson={SAMPLE_LESSON}
        introCards={SAMPLE_CARDS}
        silentMode
        autoPlayAudio
        speakingMode="focus"
        totalTargetCount={7}
        hasSpeakingSupport
        onToggleSilent={jest.fn()}
        onToggleAutoPlay={jest.fn()}
        onSelectSpeakingMode={jest.fn()}
        onStart={jest.fn()}
      />
    );

    expect(getByText("Stil oefenen staat aan")).toBeTruthy();
  });
});
