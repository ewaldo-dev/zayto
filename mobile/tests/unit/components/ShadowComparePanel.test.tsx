import { fireEvent, render } from "@testing-library/react-native";
import { ShadowComparePanel } from "../../../src/components/exercises/ShadowComparePanel";

jest.mock("lucide-react-native", () => ({
  ArrowRight: () => null,
  Bookmark: () => null,
  Check: () => null,
  Mic: () => null,
  RotateCcw: () => null,
  Volume2: () => null,
}));

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

describe("ShadowComparePanel", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("renders SuryoyeButton actions with single haptic per press and balanced tip wrapping", async () => {
    const haptics = jest.requireMock("../../../src/core/utils/hapticsUtils");
    const onNeedsPractice = jest.fn();
    const onComplete = jest.fn();

    const { getByText, getByTestId } = await render(
      <ShadowComparePanel
        playbackPhase="idle"
        kinestheticCheckNl="Houd je lippen ontspannen voor de zachte klank."
        doneLabelNl="Klinkt goed"
        needsPracticeLabelNl="Bewaar voor later"
        onPlayNative={jest.fn()}
        onReplayComparison={jest.fn()}
        onRetry={jest.fn()}
        onNeedsPractice={onNeedsPractice}
        onComplete={onComplete}
      />
    );

    const tipNode = getByText("Houd je lippen ontspannen voor de zachte\u00A0klank.");
    expect(tipNode.props.textBreakStrategy).toBe("balanced");
    expect(tipNode.props.android_hyphenationFrequency).toBe("none");

    const hintNode = getByText("Tik op Jouw stem om opnieuw te\u00A0vergelijken");
    expect(hintNode.props.textBreakStrategy).toBe("balanced");

    const saveBtn = getByTestId("shadow-eval-save-btn");
    expect(saveBtn).toBeTruthy();
    await fireEvent.press(getByText("Bewaar voor later"));
    expect(onNeedsPractice).toHaveBeenCalledTimes(1);
    expect(haptics.triggerSelectionHaptic).toHaveBeenCalledTimes(1);

    const completeBtn = getByTestId("shadow-eval-complete-btn");
    expect(completeBtn).toBeTruthy();
    await fireEvent.press(getByText("Klinkt goed"));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(haptics.triggerNotificationHaptic).toHaveBeenCalledWith("success");
    expect(haptics.triggerNotificationHaptic).toHaveBeenCalledTimes(1);
  });

  test("renders Nog eens secondary button when onNeedsPractice is omitted", async () => {
    const onRetry = jest.fn();
    const { getByText } = await render(
      <ShadowComparePanel
        playbackPhase="idle"
        doneLabelNl="Klaar"
        onPlayNative={jest.fn()}
        onReplayComparison={jest.fn()}
        onRetry={onRetry}
        onComplete={jest.fn()}
      />
    );

    await fireEvent.press(getByText("Nog eens"));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
