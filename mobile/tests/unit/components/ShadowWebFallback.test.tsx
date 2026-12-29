import { act, fireEvent, render } from "@testing-library/react-native";
import { ShadowWebFallback } from "../../../src/components/exercises/ShadowWebFallback";
import { triggerSelectionHaptic } from "../../../src/core/utils/hapticsUtils";

jest.mock("lucide-react-native", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    Check: () => React.createElement(View, { testID: "icon-check" }),
    Volume2: () => React.createElement(View, { testID: "icon-volume" }),
  };
});

jest.mock("../../../src/core/utils/hapticsUtils", () => ({
  triggerSelectionHaptic: jest.fn(),
  triggerImpactHaptic: jest.fn(),
  triggerNotificationHaptic: jest.fn(),
}));

describe("ShadowWebFallback", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("advances through listen, repeat, and complete steps and leaves playback haptics to the audio manager", async () => {
    const onPlayNative = jest.fn().mockResolvedValue(undefined);
    const onComplete = jest.fn();

    const { getByText, getByTestId } = await render(
      <ShadowWebFallback
        kinestheticCheckNl="Zeg de klank rustig na."
        doneLabelNl="Klinkt goed"
        onPlayNative={onPlayNative}
        onComplete={onComplete}
      />
    );

    expect(getByText("Zeg de klank rustig na.")).toBeTruthy();
    expect(getByTestId("icon-volume")).toBeTruthy();

    await fireEvent.press(getByText("Luister en spreek hardop na"));
    expect(onPlayNative).toHaveBeenCalledTimes(1);
    expect(triggerSelectionHaptic).not.toHaveBeenCalled();
    expect(getByText("Luister opnieuw en vergelijk")).toBeTruthy();

    await fireEvent.press(getByText("Luister opnieuw en vergelijk"));
    expect(onPlayNative).toHaveBeenCalledTimes(2);
    expect(triggerSelectionHaptic).not.toHaveBeenCalled();
    expect(getByTestId("icon-check")).toBeTruthy();
    expect(getByText("Klinkt goed")).toBeTruthy();

    await fireEvent.press(getByText("Klinkt goed"));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(triggerSelectionHaptic).toHaveBeenCalledTimes(1);
  });

  test("ignores overlapping taps while native audio playback is in flight", async () => {
    let resolvePlay!: () => void;
    const onPlayNative = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          resolvePlay = resolve;
        })
    );
    const onComplete = jest.fn();

    const { getByText } = await render(
      <ShadowWebFallback
        doneLabelNl="Klinkt goed"
        onPlayNative={onPlayNative}
        onComplete={onComplete}
      />
    );

    await fireEvent.press(getByText("Luister en spreek hardop na"));
    await fireEvent.press(getByText("Luister en spreek hardop na"));

    expect(onPlayNative).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolvePlay();
      await Promise.resolve();
    });
  });
});
