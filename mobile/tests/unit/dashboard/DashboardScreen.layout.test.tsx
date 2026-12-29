import React from "react";
import { StyleSheet, Text } from "react-native";
import { render } from "@testing-library/react-native";
import DashboardScreen from "../../../src/features/dashboard/DashboardScreen";
import { useAppStore } from "../../../src/store/useAppStore";

const mockCreateElement = React.createElement;
const mockText = Text;

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockIsBackupNoticeSeen = jest.fn(() => false);
const mockIsWelcomeBackPending = jest.fn(() => false);

jest.mock("expo-router", () => ({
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
        kind: "script_lesson",
        lesson: { id: "script_2", order: 2 },
        completedCount: 1,
        totalCount: 6,
      },
      phases: [],
      currentPhase: null,
      totalChaptersCount: 0,
      isScriptGateActive: true,
    },
    breakdown: {
      learningCount: 0,
      reviewCount: 0,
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
      isPlacementRelevant: true,
    },
    onboardingPrefs: {
      completed: true,
      legalAcceptedAt: "2026-12-01T00:00:00.000Z",
      learnerProfile: "beginner",
    },
  }),
}));

jest.mock("../../../src/features/dashboard/components/DashboardHeroCard", () => ({
  DashboardHeroCard: () =>
    mockCreateElement(mockText, { testID: "dashboard-hero-marker" }, "HERO"),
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
      totalXp: 120,
      todayXp: 60,
      dailyGoalXp: 100,
      currentStreak: 3,
      scriptMode: "dual",
    });
  });

  test("renders sections in order: Hero -> Backup banner -> CourseProgressStrip -> DailyGoalStrip -> Alphabet overview", async () => {
    const { toJSON } = await render(<DashboardScreen />);
    const serialized = JSON.stringify(toJSON());

    const heroIdx = serialized.indexOf("dashboard-hero-marker");
    const backupIdx = serialized.indexOf("dashboard-backup-upgrade-notice");
    const courseIdx = serialized.indexOf("dashboard-course-marker");
    const goalIdx = serialized.indexOf("Dagdoel");
    const alphabetIdx = serialized.indexOf("Alfabetoverzicht (22 letters)");

    expect(heroIdx).toBeGreaterThan(-1);
    expect(backupIdx).toBeGreaterThan(heroIdx);
    expect(courseIdx).toBeGreaterThan(backupIdx);
    expect(goalIdx).toBeGreaterThan(courseIdx);
    expect(alphabetIdx).toBeGreaterThan(goalIdx);
  });

  test("omits DailyGoalStrip and backup banner cleanly when inactive (0 XP + seen notice)", async () => {
    mockIsBackupNoticeSeen.mockReturnValue(true);
    useAppStore.setState({ todayXp: 0 });

    const { queryByTestId, queryByText } = await render(<DashboardScreen />);
    expect(queryByTestId("dashboard-backup-upgrade-notice")).toBeNull();
    expect(queryByText("Dagdoel", { includeHiddenElements: true })).toBeNull();
  });

  test("keeps >= 44x44pt Settings hit area inside safe bounds without overlap", async () => {
    const { getByLabelText } = await render(<DashboardScreen />);
    const settingsBtn = getByLabelText("Instellingen");

    const style = StyleSheet.flatten(settingsBtn.props.style as never) as {
      width?: number;
      height?: number;
    };
    const hitSlop = settingsBtn.props.hitSlop as {
      top: number;
      right: number;
      bottom: number;
      left: number;
    };

    expect((style.width ?? 0) + hitSlop.left + hitSlop.right).toBeGreaterThanOrEqual(44);
    expect((style.height ?? 0) + hitSlop.top + hitSlop.bottom).toBeGreaterThanOrEqual(44);
    expect(hitSlop.top).toBeLessThanOrEqual(10);
    expect(hitSlop.bottom).toBeLessThan(8);
  });
});
