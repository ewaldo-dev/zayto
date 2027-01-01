import { fireEvent, render, waitFor } from "@testing-library/react-native";
import {
  DAILY_GOAL_HINT_NL,
  DAILY_GOAL_SAVE_FAILED_NL,
} from "../../../src/core/config/dailyGoalOptions";
import { DailyPracticeSection } from "../../../src/features/settings/components/DailyPracticeSection";
import { useAppStore } from "../../../src/store/useAppStore";

const mockSaveUserPreferences = jest.fn();

jest.mock("../../../src/features/reminders/components/ReminderSettingsRow", () => ({
  ReminderSettingsRow: () => null,
}));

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

describe("DailyPracticeSection", () => {
  beforeEach(() => {
    mockSaveUserPreferences.mockReset();
    mockSaveUserPreferences.mockImplementation((preferences: unknown) => preferences);
    useAppStore.setState({
      dailyGoal: "calm",
      dailyGoalXp: 30,
    });
  });

  test("shows the daily goal with its explanation", async () => {
    const view = await render(<DailyPracticeSection shows={() => true} />);
    expect(view.getByText("Dagelijks oefenen")).toBeTruthy();
    expect(view.getByText("Rustig, 30 XP per dag")).toBeTruthy();
  });

  test("stores another goal and closes the sheet", async () => {
    const view = await render(<DailyPracticeSection shows={() => true} />);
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
    const view = await render(<DailyPracticeSection shows={() => true} />);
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
});
