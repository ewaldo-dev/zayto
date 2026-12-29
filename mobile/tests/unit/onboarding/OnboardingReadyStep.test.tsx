import { Platform } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { SURYOYE_PALETTE, type SuryoyeTheme } from "../../../src/theme/colors";
import { OnboardingReadyStep } from "../../../src/features/onboarding/components/OnboardingReadyStep";

const LIGHT_THEME: SuryoyeTheme = { ...SURYOYE_PALETTE.light, isDark: false };

jest.mock("lucide-react-native", () => ({
  HardDrive: () => null,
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
        cloudBackupEnabled={true}
        onToggleAutoPlay={noop}
        onToggleCloudBackup={noop}
      />
    );
    expect(beginner.getByText("JE BENT ER BIJNA")).toBeTruthy();
    expect(beginner.getByText("Klaar voor je eerste les")).toBeTruthy();
    expect(
      beginner.getByText(
        "Je begint bij de basis van het Serto-schrift. Je voorkeuren hieronder pas je later altijd aan in instellingen."
      )
    ).toBeTruthy();

    const heritage = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="heritage"
        autoPlay={true}
        cloudBackupEnabled={true}
        onToggleAutoPlay={noop}
        onToggleCloudBackup={noop}
      />
    );
    expect(heritage.getByText("Klaar voor je eerste les")).toBeTruthy();
    expect(
      heritage.getByText(
        "Je koppelt bekende klanken direct aan het Serto-schrift. Je voorkeuren hieronder pas je later altijd aan in instellingen."
      )
    ).toBeTruthy();

    const reader = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="reader"
        autoPlay={true}
        cloudBackupEnabled={true}
        onToggleAutoPlay={noop}
        onToggleCloudBackup={noop}
      />
    );
    expect(reader.getByText("Klaar voor je leestest")).toBeTruthy();
    expect(
      reader.getByText(
        "We starten met een korte leestest om je startpunt te bepalen. Je voorkeuren hieronder pas je later altijd aan in instellingen."
      )
    ).toBeTruthy();
  });

  test("renders full-row switches with fixed labels, sublabels, and non-disabled Switch visuals", async () => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
    const onToggleAutoPlay = jest.fn();
    const onToggleCloudBackup = jest.fn();

    const { getByTestId, getByText } = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="beginner"
        autoPlay={true}
        cloudBackupEnabled={true}
        onToggleAutoPlay={onToggleAutoPlay}
        onToggleCloudBackup={onToggleCloudBackup}
      />
    );

    const audioRow = getByTestId("onboarding-audio-toggle");
    const backupRow = getByTestId("onboarding-backup-toggle");
    expect(audioRow.props.accessibilityRole).toBe("switch");
    expect(audioRow.props.accessibilityState).toEqual({ checked: true });
    expect(backupRow.props.accessibilityRole).toBe("switch");
    expect(backupRow.props.accessibilityState).toEqual({ checked: true });

    expect(getByText("Geluid automatisch")).toBeTruthy();
    expect(getByText("Spreekt woorden direct uit")).toBeTruthy();
    expect(getByText("Kopie van je voortgang")).toBeTruthy();
    expect(getByText("Automatische kopie via je toestel. Niet gegarandeerd.")).toBeTruthy();

    const switches = [
      getByTestId("onboarding-audio-switch", { includeHiddenElements: true }),
      getByTestId("onboarding-backup-switch", { includeHiddenElements: true }),
    ];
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
    await fireEvent.press(backupRow);
    expect(onToggleAutoPlay).toHaveBeenCalledTimes(1);
    expect(onToggleCloudBackup).toHaveBeenCalledTimes(1);
  });

  test("keeps fixed primary labels when OFF and makes no backup promise on iOS", async () => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: "ios" });
    const noop = jest.fn();

    const iosOn = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="beginner"
        autoPlay={false}
        cloudBackupEnabled={true}
        onToggleAutoPlay={noop}
        onToggleCloudBackup={noop}
      />
    );
    expect(iosOn.getByText("Geluid automatisch")).toBeTruthy();
    expect(iosOn.getByText("Alleen afspelen wanneer je tikt")).toBeTruthy();
    expect(iosOn.getByText("Automatische kopie via je toestel. Niet gegarandeerd.")).toBeTruthy();

    const iosOff = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="beginner"
        autoPlay={false}
        cloudBackupEnabled={false}
        onToggleAutoPlay={noop}
        onToggleCloudBackup={noop}
      />
    );
    expect(iosOff.getByText("Kopie van je voortgang")).toBeTruthy();
    expect(iosOff.getByText("Uitgeschakeld, blijft alleen op dit toestel")).toBeTruthy();
  });

  test("hides the backup row on web while keeping the audio row", async () => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: "web" });
    const noop = jest.fn();

    const { getByTestId, queryByTestId } = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="beginner"
        autoPlay={true}
        cloudBackupEnabled={true}
        onToggleAutoPlay={noop}
        onToggleCloudBackup={noop}
      />
    );

    expect(getByTestId("onboarding-audio-toggle")).toBeTruthy();
    expect(queryByTestId("onboarding-backup-toggle")).toBeNull();
  });
});
