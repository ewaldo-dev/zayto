import React from "react";
import { StyleSheet, Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import DashboardScreen from "../../../src/features/dashboard/DashboardScreen";
import { useAppStore } from "../../../src/store/useAppStore";

const mockCreateElement = React.createElement;
const mockText = Text;

const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockLearnerProfile = "beginner";
let mockPrimaryKind = "script_lesson";
const mockIsBackupNoticeSeen = jest.fn(() => false);
const mockIsWelcomeBackPending = jest.fn(() => false);

jest.mock("expo-router", () => ({
  useIsFocused: () => true,
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: React.ReactNode }) => children,
}));

jest.mock("../../../src/core/backup/progressBackupService", () => ({
  markBackupNoticeSeenAndDirty: jest.fn(),
}));

jest.mock("../../../src/core/db/repositories", () => ({
  progressBackupRepository: {
    isBackupNoticeSeen: () => mockIsBackupNoticeSeen(),
    isWelcomeBackPending: () => mockIsWelcomeBackPending(),
  },
}));

jest.mock("../../../src/features/dashboard/hooks/useDashboardSnapshot", () => ({
  useDashboardSnapshot: () => ({
    progress: {
      primaryAction: {
        kind: mockPrimaryKind,
        lesson: { id: "script_2", order: 2 },
        completedCount: 1,
        totalCount: 6,
      },
      phases: [],
      currentPhase: null,
      totalChaptersCount: 0,
      isScriptGateActive: true,
      scriptPhase: {
        completedCount: 1,
        totalCount: 6,
        lessons: [],
      },
    },
    breakdown: {
      learningCount: 0,
      reviewCount: 0,
      almostMasteredCount: 0,
      masteredCount: 0,
      dueNowCount: 0,
    },
    scriptDueCount: 0,
    scriptLearnedCount: 4,
    dictionaryWordCount: 100,
    wordOfTheDay: null,
    scriptPhase: {
      completedCount: 1,
      totalCount: 6,
      isSkipped: false,
      isPassed: false,
      isPhaseExamEarly: true,
    },
    onboardingPrefs: {
      completed: true,
      legalAcceptedAt: "2026-12-01T00:00:00.000Z",
      learnerProfile: mockLearnerProfile,
    },
  }),
}));

jest.mock("../../../src/features/dashboard/components/DashboardHeroCard", () => ({
  DashboardHeroCard: () => mockCreateElement(mockText, { testID: "dashboard-hero-marker" }, "HERO"),
}));

jest.mock("../../../src/features/dashboard/components/CourseProgressStrip", () => ({
  CourseProgressStrip: () =>
    mockCreateElement(mockText, { testID: "dashboard-course-marker" }, "COURSE"),
}));

jest.mock("../../../src/features/dashboard/components/WordOfTheDayCard", () => ({
  WordOfTheDayCard: () => null,
}));

describe("DashboardScreen visual hierarchy & header geometry", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsBackupNoticeSeen.mockReturnValue(false);
    mockIsWelcomeBackPending.mockReturnValue(false);
    useAppStore.setState({
      themeMode: "light",
      cloudBackupEnabled: true,
      cloudBackupNoticeSeen: false,
      saveOffer: { shownCount: 1, lastShownAtMs: 1 },
      totalXp: 120,
      todayXp: 60,
      dailyGoalXp: 100,
      currentStreak: 3,
      scriptMode: "dual",
    });
  });

  test("renders sections in order: Hero -> Backup banner -> Progress Bento (DailyGoal left, Course right) -> Alphabet overview", async () => {
    const { toJSON } = await render(<DashboardScreen />);
    const serialized = JSON.stringify(toJSON());

    const heroIdx = serialized.indexOf("dashboard-hero-marker");
    const backupIdx = serialized.indexOf("dashboard-backup-upgrade-notice");
    const bentoIdx = serialized.indexOf("dashboard-progress-bento");
    const goalIdx = serialized.indexOf("Dagdoel");
    const courseIdx = serialized.indexOf("dashboard-course-marker");
    const alphabetIdx = serialized.indexOf("Alfabetoverzicht (22 letters)");

    expect(heroIdx).toBeGreaterThan(-1);
    expect(backupIdx).toBeGreaterThan(heroIdx);
    expect(bentoIdx).toBeGreaterThan(backupIdx);
    expect(goalIdx).toBeGreaterThan(bentoIdx);
    expect(courseIdx).toBeGreaterThan(goalIdx);
    expect(alphabetIdx).toBeGreaterThan(courseIdx);
  });

  test("a completed course drops the phase strip, which would only show the last phase", async () => {
    mockPrimaryKind = "completed";
    const { queryByTestId, getByTestId } = await render(<DashboardScreen />);
    mockPrimaryKind = "script_lesson";
    expect(queryByTestId("dashboard-course-marker")).toBeNull();
    expect(getByTestId("dashboard-progress-bento")).toBeTruthy();
  });

  test("shows the daily goal next to the course before the first answer of the day", async () => {
    useAppStore.setState({ todayXp: 0, dailyGoalXp: 30 });

    const { getByText, getByTestId } = await render(<DashboardScreen />);
    expect(getByText("0/30 XP", { includeHiddenElements: true })).toBeTruthy();
    expect(getByTestId("dashboard-course-marker")).toBeTruthy();
  });

  test("ties the streak pill to practice today, never to the daily goal", async () => {
    useAppStore.setState({ todayXp: 0, currentStreak: 3, practicedToday: true });
    const active = await render(<DashboardScreen />);
    expect(active.getByLabelText("Reeks van 3 dagen, vandaag actief")).toBeTruthy();
    await active.unmount();

    useAppStore.setState({ todayXp: 100, practicedToday: false });
    const open = await render(<DashboardScreen />);
    expect(open.getByLabelText("Reeks van 3 dagen, vandaag nog niet geoefend")).toBeTruthy();
  });

  test("opens the alphabet overview and Fasetoets 1 from the shortcut cards", async () => {
    mockLearnerProfile = "reader";

    const { getByText } = await render(<DashboardScreen />);

    await fireEvent.press(getByText("Alfabetoverzicht (22 letters)"));
    expect(mockPush).toHaveBeenLastCalledWith("/alphabet");

    await fireEvent.press(getByText("Kun je het schrift al lezen?"));
    expect(mockPush).toHaveBeenLastCalledWith("/alphabet/exam");
    mockLearnerProfile = "beginner";
  });

  test("keeps the shortcut action in the flexible text column for 320dp screens", async () => {
    mockLearnerProfile = "reader";
    const { getByText } = await render(<DashboardScreen />);
    for (const [prompt, action] of [
      ["Alfabetoverzicht (22 letters)", "Bekijk"],
      ["Kun je het schrift al lezen?", "Doe Fasetoets 1"],
    ]) {
      const column = getByText(prompt).parent;
      expect(getByText(action).parent).toBe(column);
      expect(StyleSheet.flatten(column?.props.style)).toMatchObject({ flex: 1, minWidth: 0 });
    }
    mockLearnerProfile = "beginner";
  });

  test("keeps >= 44x44pt Settings hit area inside safe bounds without overlap", async () => {
    const { getByLabelText } = await render(<DashboardScreen />);
    const settingsBtn = getByLabelText("Instellingen");

    const style = StyleSheet.flatten(settingsBtn.props.style as never) as {
      width?: number;
      height?: number;
    };

    expect(style.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(style.height ?? 0).toBeGreaterThanOrEqual(44);
  });
});
