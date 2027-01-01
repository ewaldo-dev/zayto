import { fireEvent, render } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { setHapticsEnabled } from "../../../src/core/utils/hapticsUtils";
import { SoundAndSpeakingSection } from "../../../src/features/settings/components/SoundAndSpeakingSection";
import { playCue } from "../../../src/engine/feedbackSounds";
import { useAppStore } from "../../../src/store/useAppStore";

const mockSaveUserPreferences = jest.fn();

jest.mock("../../../src/engine/feedbackSounds", () => ({ playCue: jest.fn() }));

jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("../../../src/core/backup/progressBackupService", () => ({
  markProgressBackupDirty: jest.fn(),
}));

jest.mock("../../../src/core/db/repositories", () => ({
  userPreferencesRepository: {
    saveUserPreferences: (...args: unknown[]) => mockSaveUserPreferences(...args),
  },
}));

/** The rows that the settings controller drives; sound and vibration read the store. */
const controls = (reviewSilentMode = false) => ({
  reviewSilentMode,
  handleToggleSilentMode: jest.fn(),
  scriptSpeakingMode: "all" as const,
  openSpeakingSheet: jest.fn(),
  scriptAutoPlayAudio: false,
  handleToggleAutoPlayAudio: jest.fn(),
});

describe("SoundAndSpeakingSection", () => {
  beforeEach(() => {
    jest.mocked(playCue).mockClear();
    mockSaveUserPreferences.mockReset();
    mockSaveUserPreferences.mockImplementation((preferences: unknown) => preferences);
    setHapticsEnabled(true);
    useAppStore.setState({ soundEffects: true, haptics: true, reviewSilentMode: false });
  });

  afterAll(() => setHapticsEnabled(true));

  test("shows the sound and vibration rows with their explanation", async () => {
    const view = await render(<SoundAndSpeakingSection ctrl={controls()} shows={() => true} />);
    expect(view.getByText("Geluid en spreken")).toBeTruthy();
    expect(view.getByText("Korte tonen bij antwoorden en afronden")).toBeTruthy();
    expect(view.getByText("Zachte tik bij kiezen en antwoorden")).toBeTruthy();
  });

  test("pauses speaking, autoplay, and sound during silent practice, not vibration", async () => {
    useAppStore.setState({ reviewSilentMode: true });
    const view = await render(
      <SoundAndSpeakingSection ctrl={controls(true)} pausedAlert="Gepauzeerd" shows={() => true} />
    );
    expect(view.getAllByText("Gepauzeerd")).toHaveLength(3);
    const soundRow = view.getByLabelText("Geluidseffecten");
    expect(soundRow.props.accessibilityState).toMatchObject({ checked: true, disabled: true });

    await fireEvent.press(soundRow);
    expect(mockSaveUserPreferences).not.toHaveBeenCalled();
    await fireEvent.press(view.getByLabelText("Trillingen"));
    expect(useAppStore.getState().haptics).toBe(false);
  });

  test("lets the learner hear a tone when sound is turned on, and only when it was saved", async () => {
    const view = await render(<SoundAndSpeakingSection ctrl={controls()} shows={() => true} />);
    await fireEvent.press(view.getByLabelText("Geluidseffecten"));
    expect(playCue).not.toHaveBeenCalled();
    await fireEvent.press(view.getByLabelText("Geluidseffecten"));
    expect(playCue).toHaveBeenCalledTimes(1);
    expect(playCue).toHaveBeenCalledWith("correct-1");

    await fireEvent.press(view.getByLabelText("Geluidseffecten"));
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockSaveUserPreferences.mockImplementationOnce(() => {
      throw new Error("disk full");
    });
    await fireEvent.press(view.getByLabelText("Geluidseffecten"));
    expect(playCue).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();
  });

  test("toggles sound, and confirms haptics with one tap when they are turned on", async () => {
    const view = await render(<SoundAndSpeakingSection ctrl={controls()} shows={() => true} />);
    await fireEvent.press(view.getByLabelText("Geluidseffecten"));
    expect(useAppStore.getState().soundEffects).toBe(false);

    await fireEvent.press(view.getByLabelText("Trillingen"));
    jest.mocked(Haptics.selectionAsync).mockClear();
    await fireEvent.press(view.getByLabelText("Trillingen"));
    expect(useAppStore.getState().haptics).toBe(true);
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });
});
