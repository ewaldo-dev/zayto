import { fireEvent, render, waitFor } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import {
  DAILY_GOAL_HINT_NL,
  DAILY_GOAL_SAVE_FAILED_NL,
} from "../../../src/core/config/dailyGoalOptions";
import { setHapticsEnabled } from "../../../src/core/utils/hapticsUtils";
import { DailyGoalAndEffectsSection } from "../../../src/features/settings/components/DailyGoalAndEffectsSection";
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

describe("DailyGoalAndEffectsSection", () => {
  beforeEach(() => {
    jest.mocked(playCue).mockClear();
    mockSaveUserPreferences.mockReset();
    mockSaveUserPreferences.mockImplementation((preferences: unknown) => preferences);
    setHapticsEnabled(true);
    useAppStore.setState({
      dailyGoal: "calm",
      dailyGoalXp: 30,
      soundEffects: true,
      haptics: true,
      reviewSilentMode: false,
    });
  });

  afterAll(() => setHapticsEnabled(true));

  test("shows the goal, sound, and haptics rows with their explanation", async () => {
    const view = await render(<DailyGoalAndEffectsSection />);
    expect(view.getByText("Dagdoel, geluid en trillingen")).toBeTruthy();
    expect(view.getByText("Rustig, 30 XP per dag")).toBeTruthy();
    expect(view.getByText("Korte tonen bij antwoorden en afronden")).toBeTruthy();
    expect(view.getByText("Zachte tik bij kiezen en antwoorden")).toBeTruthy();
  });

  test("stores another goal and closes the sheet", async () => {
    const view = await render(<DailyGoalAndEffectsSection />);
    await fireEvent.press(view.getByText("Dagdoel"));
    expect(view.getByText(DAILY_GOAL_HINT_NL)).toBeTruthy();

    await fireEvent.press(view.getByText("Regelmatig"));
    await waitFor(() => expect(view.queryByText(DAILY_GOAL_HINT_NL)).toBeNull());
    expect(view.getByText("Regelmatig, 60 XP per dag")).toBeTruthy();
    expect(useAppStore.getState().dailyGoalXp).toBe(60);
  });

  test("keeps the sheet open and the old goal when saving fails", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockSaveUserPreferences.mockImplementationOnce(() => {
      throw new Error("disk full");
    });
    const view = await render(<DailyGoalAndEffectsSection />);
    await fireEvent.press(view.getByText("Dagdoel"));
    await fireEvent.press(view.getByText("Intensief"));
    expect(view.getByText(DAILY_GOAL_HINT_NL)).toBeTruthy();
    expect(useAppStore.getState().dailyGoal).toBe("calm");
    expect(view.getByText(DAILY_GOAL_SAVE_FAILED_NL)).toBeTruthy();

    await fireEvent.press(view.getByText("Intensief"));
    await waitFor(() => expect(view.queryByText(DAILY_GOAL_SAVE_FAILED_NL)).toBeNull());
    expect(useAppStore.getState().dailyGoal).toBe("intensive");
    warnSpy.mockRestore();
  });

  test("pauses only the sound row during silent practice and keeps its stored value", async () => {
    useAppStore.setState({ reviewSilentMode: true });
    const view = await render(<DailyGoalAndEffectsSection pausedAlert="Gepauzeerd" />);
    expect(view.getAllByText("Gepauzeerd")).toHaveLength(1);
    const soundRow = view.getByLabelText("Geluidseffecten");
    expect(soundRow.props.accessibilityState).toMatchObject({ checked: true, disabled: true });

    await fireEvent.press(soundRow);
    expect(mockSaveUserPreferences).not.toHaveBeenCalled();
    await fireEvent.press(view.getByLabelText("Trillingen"));
    expect(useAppStore.getState().haptics).toBe(false);
  });

  test("lets the learner hear a tone when sound is turned on, and only when it was saved", async () => {
    const view = await render(<DailyGoalAndEffectsSection />);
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
    const view = await render(<DailyGoalAndEffectsSection />);
    await fireEvent.press(view.getByLabelText("Geluidseffecten"));
    expect(useAppStore.getState().soundEffects).toBe(false);

    await fireEvent.press(view.getByLabelText("Trillingen"));
    jest.mocked(Haptics.selectionAsync).mockClear();
    await fireEvent.press(view.getByLabelText("Trillingen"));
    expect(useAppStore.getState().haptics).toBe(true);
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });
});
