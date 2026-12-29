import { Platform } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { SURYOYE_PALETTE, type SuryoyeTheme } from "../../../src/theme/colors";
import { OnboardingReadyStep } from "../../../src/features/onboarding/components/OnboardingReadyStep";

const LIGHT_THEME: SuryoyeTheme = { ...SURYOYE_PALETTE.light, isDark: false };

jest.mock("lucide-react-native", () => ({
  Leaf: () => null,
  Volume2: () => null,
  VolumeX: () => null,
}));

describe("OnboardingReadyStep", () => {
  const originalOs = Platform.OS;

  afterEach(() => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: originalOs });
  });

  test("renders dynamic title and web-safe subtitle for beginner, heritage, and reader", async () => {
    const noop = jest.fn();

    const beginner = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="beginner"
        autoPlay={true}
        onToggleAutoPlay={noop}
      />
    );
    expect(beginner.getByText("JE BENT ER BIJNA")).toBeTruthy();
    expect(beginner.getByText("Klaar voor je eerste les")).toBeTruthy();
    expect(
      beginner.getByText(
        "Je begint bij de basis van het Serto-schrift. Je voorkeur hieronder pas je later altijd aan in instellingen."
      )
    ).toBeTruthy();

    const heritage = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="heritage"
        autoPlay={true}
        onToggleAutoPlay={noop}
      />
    );
    expect(heritage.getByText("Klaar voor je eerste les")).toBeTruthy();
    expect(
      heritage.getByText(
        "Je koppelt bekende klanken direct aan het Serto-schrift. Je voorkeur hieronder pas je later altijd aan in instellingen."
      )
    ).toBeTruthy();

    const reader = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="reader"
        autoPlay={true}
        onToggleAutoPlay={noop}
      />
    );
    expect(reader.getByText("Klaar voor je leestest")).toBeTruthy();
    expect(
      reader.getByText(
        "We starten met een korte leestest om je startpunt te bepalen. Je voorkeur hieronder pas je later altijd aan in instellingen."
      )
    ).toBeTruthy();
  });

  test("renders full-row switches with fixed labels, sublabels, and non-disabled Switch visuals", async () => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
    const onToggleAutoPlay = jest.fn();

    const { getByTestId, getByText } = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="beginner"
        autoPlay={true}
        onToggleAutoPlay={onToggleAutoPlay}
      />
    );

    const audioRow = getByTestId("onboarding-audio-toggle");
    expect(audioRow.props.accessibilityRole).toBe("switch");
    expect(audioRow.props.accessibilityState).toEqual({ checked: true });

    expect(getByText("Geluid automatisch")).toBeTruthy();
    expect(getByText("Spreekt woorden direct uit")).toBeTruthy();

    const switches = [getByTestId("onboarding-audio-switch", { includeHiddenElements: true })];
    for (const sw of switches) {
      expect(sw.props.disabled).toBeFalsy();
      expect(sw.props.enabled).not.toBe(false);
      expect(sw.props.trackColorForFalse ?? sw.props.trackColor?.false).toBe(
        LIGHT_THEME.switchTrackOff
      );
      expect(sw.props.trackColorForTrue ?? sw.props.trackColor?.true).toBe(LIGHT_THEME.primary);
      expect(sw.props.thumbTintColor ?? sw.props.thumbColor).toBe(LIGHT_THEME.onPrimary);
    }

    await fireEvent.press(audioRow);
    expect(onToggleAutoPlay).toHaveBeenCalledTimes(1);
  });

  test("keeps the fixed primary label when OFF", async () => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: "ios" });
    const noop = jest.fn();

    const iosOn = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="beginner"
        autoPlay={false}
        onToggleAutoPlay={noop}
      />
    );
    expect(iosOn.getByText("Geluid automatisch")).toBeTruthy();
    expect(iosOn.getByText("Alleen afspelen wanneer je tikt")).toBeTruthy();
  });

  test.each(["android", "ios", "web"])("asks nothing about backups on %s", async (os) => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: os });
    const view = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="beginner"
        autoPlay={true}
        onToggleAutoPlay={jest.fn()}
      />
    );
    expect(view.getByTestId("onboarding-audio-toggle")).toBeTruthy();
    expect(view.queryByText(/kopie/i)).toBeNull();
  });
});
