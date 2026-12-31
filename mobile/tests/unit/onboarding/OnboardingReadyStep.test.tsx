import { Platform } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { SURYOYE_PALETTE, type SuryoyeTheme } from "../../../src/theme/colors";
import { OnboardingReadyStep } from "../../../src/features/onboarding/components/OnboardingReadyStep";

const LIGHT_THEME: SuryoyeTheme = { ...SURYOYE_PALETTE.light, isDark: false };

jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("lucide-react-native", () => ({
  Check: () => null,
  ChevronDown: () => null,
  ChevronRight: () => null,
  ClipboardCheck: () => null,
  X: () => null,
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
        onAutoPlayChange={noop}
        dailyGoal="calm"
        onDailyGoalChange={jest.fn()}
        examLevel="normal"
        onExamLevelChange={jest.fn()}
      />
    );
    expect(beginner.queryByText("JE BENT ER BIJNA")).toBeNull();
    expect(beginner.getByText("Klaar voor je eerste les")).toBeTruthy();
    expect(beginner.getByText("Je begint bij de basis van het Serto-schrift.")).toBeTruthy();

    const heritage = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="heritage"
        autoPlay={true}
        onAutoPlayChange={noop}
        dailyGoal="calm"
        onDailyGoalChange={jest.fn()}
        examLevel="normal"
        onExamLevelChange={jest.fn()}
      />
    );
    expect(heritage.getByText("Klaar voor je eerste les")).toBeTruthy();
    expect(
      heritage.getByText("Je koppelt bekende klanken direct aan het Serto-schrift.")
    ).toBeTruthy();

    const reader = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="reader"
        autoPlay={true}
        onAutoPlayChange={noop}
        dailyGoal="calm"
        onDailyGoalChange={jest.fn()}
        examLevel="normal"
        onExamLevelChange={jest.fn()}
      />
    );
    expect(reader.getByText("Klaar voor Fasetoets 1")).toBeTruthy();
    expect(reader.getByText("We starten met Fasetoets 1 om je startpunt te bepalen.")).toBeTruthy();
  });

  test("renders a full-row switch with a fixed label and sublabel, and reports the new value", async () => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
    const onAutoPlayChange = jest.fn();

    const { getByTestId, getByText } = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="beginner"
        autoPlay={true}
        onAutoPlayChange={onAutoPlayChange}
        dailyGoal="calm"
        onDailyGoalChange={jest.fn()}
        examLevel="normal"
        onExamLevelChange={jest.fn()}
      />
    );

    const audioRow = getByTestId("onboarding-audio-toggle");
    expect(audioRow.props.accessibilityRole).toBe("switch");
    expect(audioRow.props.accessibilityState).toMatchObject({ checked: true });

    expect(getByText("Uitspraak automatisch")).toBeTruthy();
    expect(getByText("Spreekt woorden direct uit")).toBeTruthy();

    await fireEvent.press(audioRow);
    expect(onAutoPlayChange).toHaveBeenCalledTimes(1);
    expect(onAutoPlayChange).toHaveBeenCalledWith(false);
  });

  test("keeps the fixed primary label when OFF", async () => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: "ios" });
    const noop = jest.fn();

    const iosOn = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="beginner"
        autoPlay={false}
        onAutoPlayChange={noop}
        dailyGoal="calm"
        onDailyGoalChange={jest.fn()}
        examLevel="normal"
        onExamLevelChange={jest.fn()}
      />
    );
    expect(iosOn.getByText("Uitspraak automatisch")).toBeTruthy();
    expect(iosOn.getByText("Alleen afspelen wanneer je tikt")).toBeTruthy();
  });

  test.each(["android", "ios", "web"])("asks nothing about backups on %s", async (os) => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: os });
    const view = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="beginner"
        autoPlay={true}
        onAutoPlayChange={jest.fn()}
        dailyGoal="calm"
        onDailyGoalChange={jest.fn()}
        examLevel="normal"
        onExamLevelChange={jest.fn()}
      />
    );
    expect(view.getByTestId("onboarding-audio-toggle")).toBeTruthy();
    expect(view.queryByText(/kopie/i)).toBeNull();
  });

  test("offers three goals as radios between the subtitle and the audio toggle", async () => {
    const onDailyGoalChange = jest.fn();
    const view = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="beginner"
        autoPlay={true}
        onAutoPlayChange={jest.fn()}
        dailyGoal="regular"
        onDailyGoalChange={onDailyGoalChange}
        examLevel="normal"
        onExamLevelChange={jest.fn()}
      />
    );
    expect(view.getByText("Kies je dagdoel")).toBeTruthy();
    expect(
      view.getByText("Met goede antwoorden verdien je XP. Je past dit later aan in Instellingen.")
    ).toBeTruthy();
    const radios = view.getAllByRole("radio");
    expect(radios.map((radio) => radio.props.accessibilityState.checked)).toEqual([
      false,
      true,
      false,
    ]);
    const serialized = JSON.stringify(view.toJSON());
    expect(serialized.indexOf("Kies je dagdoel")).toBeLessThan(serialized.indexOf("Rustig"));
    expect(serialized.indexOf("Intensief")).toBeLessThan(
      serialized.indexOf("Uitspraak automatisch")
    );

    await fireEvent.press(view.getByText("Zo'n 15 goede antwoorden (100\u00a0XP)"));
    expect(onDailyGoalChange).toHaveBeenCalledWith("intensive");
  });

  test("one row below the audio toggle opens the exam levels, without an exam size", async () => {
    const onExamLevelChange = jest.fn();
    const view = await render(
      <OnboardingReadyStep
        theme={LIGHT_THEME}
        profile="beginner"
        autoPlay={true}
        onAutoPlayChange={jest.fn()}
        dailyGoal="calm"
        onDailyGoalChange={jest.fn()}
        examLevel="normal"
        onExamLevelChange={onExamLevelChange}
      />
    );
    expect(view.getByText("Toetsnorm")).toBeTruthy();
    expect(view.getByText("Normaal (75%)")).toBeTruthy();
    expect(view.queryByText(/van de/)).toBeNull();
    expect(view.getAllByTestId("settings-row-divider")).toHaveLength(1);

    await fireEvent.press(view.getByLabelText("Toetsnorm. Normaal (75%)"));
    await fireEvent.press(view.getByText("8 van de 12 goed"));
    expect(onExamLevelChange).toHaveBeenCalledWith("lenient");
  });
});
