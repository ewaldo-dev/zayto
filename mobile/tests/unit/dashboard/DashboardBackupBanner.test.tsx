import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import DashboardScreen from "../../../src/features/dashboard/DashboardScreen";
import { useAppStore } from "../../../src/store/useAppStore";
import { buildSuryoyeTheme } from "../../../src/theme/colors";

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockMarkBackupNoticeSeenAndDirty = jest.fn();
const mockIsBackupNoticeSeen = jest.fn(() => false);
const mockIsWelcomeBackPending = jest.fn(() => false);

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: React.ReactNode }) => children,
}));

jest.mock("../../../src/core/backup/progressBackupService", () => ({
  markBackupNoticeSeenAndDirty: () => mockMarkBackupNoticeSeenAndDirty(),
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
      primaryAction: null,
      activePhaseNumber: 2,
      activePhaseTitle: "Eerste gesprekken",
      totalChapters: 4,
      completedChapters: 1,
      scriptPhaseActive: false,
      phases: [],
    },
    breakdown: {
      total: 100,
      newCount: 90,
      learningCount: 5,
      reviewCount: 3,
      masteredCount: 2,
      dueNowCount: 3,
    },
    scriptDueCount: 0,
    scriptLearnedCount: 0,
    dictionaryWordCount: 100,
    wordOfTheDay: null,
    scriptPhase: {
      completedCount: 6,
      totalCount: 6,
      isSkipped: false,
      isPassed: true,
      isPlacementRelevant: false,
    },
    onboardingPrefs: {
      completed: true,
      legalAcceptedAt: "2026-12-01T00:00:00.000Z",
    },
  }),
}));

jest.mock("../../../src/features/dashboard/components/CourseProgressStrip", () => ({
  CourseProgressStrip: () => null,
}));

jest.mock("../../../src/features/dashboard/components/DashboardHeroCard", () => ({
  DashboardHeroCard: () => null,
}));

jest.mock("../../../src/features/dashboard/components/WordOfTheDayCard", () => ({
  WordOfTheDayCard: () => null,
}));

describe("Dashboard backup upgrade banner", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsBackupNoticeSeen.mockReturnValue(false);
    mockIsWelcomeBackPending.mockReturnValue(false);
    useAppStore.setState({
      themeMode: "light",
      cloudBackupEnabled: true,
      cloudBackupNoticeSeen: false,
      totalXp: 120,
      currentStreak: 2,
      scriptMode: "dual",
    });
  });

  test.each(["light", "dark"] as const)(
    "renders streamlined banner with icon badge, flat link, and dismiss button (%s mode)",
    async (mode) => {
      useAppStore.setState({ themeMode: mode });
      const theme = buildSuryoyeTheme(mode);

      const { getByTestId, getByText, getByLabelText, queryByText } = await render(
        <DashboardScreen />
      );

      expect(getByTestId("dashboard-backup-upgrade-notice")).toBeTruthy();
      expect(getByText("Voortgang wordt voortaan automatisch bewaard.")).toBeTruthy();
      expect(queryByText("Fijn")).toBeNull();

      const badgeStyle = StyleSheet.flatten(
        getByTestId("dashboard-backup-icon-badge").props.style as never
      ) as { width?: number; height?: number; borderRadius?: number; backgroundColor?: string };
      expect(badgeStyle).toMatchObject({
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: theme.oliveSoft,
      });

      const linkTextStyle = StyleSheet.flatten(getByText("Aanpassen").props.style as never) as {
        color?: string;
      };
      expect(linkTextStyle.color).toBe(theme.primaryText);

      const linkBtn = getByLabelText("Aanpassen");
      const linkBtnStyle = StyleSheet.flatten(linkBtn.props.style as never) as {
        minHeight?: number;
      };
      expect(linkBtnStyle.minHeight).toBeGreaterThanOrEqual(44);

      const dismissBtn = getByLabelText("Melding sluiten");
      const dismissStyle = StyleSheet.flatten(dismissBtn.props.style as never) as {
        minWidth?: number;
        minHeight?: number;
      };
      expect(dismissStyle.minWidth).toBeGreaterThanOrEqual(44);
      expect(dismissStyle.minHeight).toBeGreaterThanOrEqual(44);
    }
  );

  test("dismisses banner and marks notice seen when tapping 'Melding sluiten'", async () => {
    const { getByLabelText, queryByTestId } = await render(<DashboardScreen />);

    await fireEvent.press(getByLabelText("Melding sluiten"));
    expect(mockMarkBackupNoticeSeenAndDirty).toHaveBeenCalledTimes(1);
    expect(queryByTestId("dashboard-backup-upgrade-notice")).toBeNull();
  });

  test("marks notice seen and navigates to /settings?focus=backup when tapping 'Aanpassen'", async () => {
    const { getByLabelText, queryByTestId } = await render(<DashboardScreen />);

    await fireEvent.press(getByLabelText("Aanpassen"));
    expect(mockMarkBackupNoticeSeenAndDirty).toHaveBeenCalledTimes(1);
    expect(queryByTestId("dashboard-backup-upgrade-notice")).toBeNull();
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/settings",
      params: { focus: "backup" },
    });
  });
});
