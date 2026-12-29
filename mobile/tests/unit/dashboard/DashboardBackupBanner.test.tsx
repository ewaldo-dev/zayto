import React from "react";
import { Platform, StyleSheet } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import DashboardScreen from "../../../src/features/dashboard/DashboardScreen";
import { BETA_REINSTALL_WARNING_NL } from "../../../src/features/backup/model/backupCopy";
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
      lastManualExportAtMs: null,
      linkedProgressFile: null,
      saveOffer: { shownCount: 1, lastShownAtMs: 1 },
      saveOfferArmed: false,
      totalXp: 120,
      currentStreak: 2,
      scriptMode: "dual",
    });
  });

  test("stays away once the learner saved a file", async () => {
    useAppStore.setState({ lastManualExportAtMs: 1 });
    const { queryByTestId } = await render(<DashboardScreen />);
    expect(queryByTestId("dashboard-backup-upgrade-notice")).toBeNull();
  });

  test("waits for the full-screen offer on Android", async () => {
    const originalOs = Platform.OS;
    (Platform as { OS: string }).OS = "android";
    try {
      useAppStore.setState({
        saveOffer: { shownCount: 0, lastShownAtMs: null },
        saveOfferArmed: true,
      });
      const view = await render(<DashboardScreen />);
      expect(view.queryByTestId("dashboard-backup-upgrade-notice")).toBeNull();

      useAppStore.setState({ saveOfferArmed: false });
      await view.rerender(<DashboardScreen />);
      expect(view.getByTestId("dashboard-backup-upgrade-notice")).toBeTruthy();
    } finally {
      (Platform as { OS: string }).OS = originalOs;
    }
  });

  test("reports a linked file that can no longer be updated, without a dismiss button", async () => {
    const link = { uri: "content://x", name: "x.json", signature: "s", writtenAtMs: 1 };
    useAppStore.setState({ linkedProgressFile: { ...link, error: null } });
    const view = await render(<DashboardScreen />);
    expect(view.queryByTestId("dashboard-backup-upgrade-notice")).toBeNull();

    useAppStore.setState({ linkedProgressFile: { ...link, error: "no_access" } });
    await view.rerender(<DashboardScreen />);
    expect(view.getByText(/kon niet worden bijgewerkt/)).toBeTruthy();
    expect(view.queryByTestId("dashboard-backup-notice-dismiss")).toBeNull();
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
      expect(
        getByText("Verwijder je Zayto of wissel je van telefoon? Sla eerst je voortgang op.")
      ).toBeTruthy();
      expect(queryByText("Fijn")).toBeNull();

      const badgeStyle = StyleSheet.flatten(
        getByTestId("dashboard-backup-icon-badge").props.style as never
      ) as { width?: number; height?: number; borderRadius?: number; backgroundColor?: string };
      expect(badgeStyle).toMatchObject({
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: theme.goldSoft,
      });

      const linkTextStyle = StyleSheet.flatten(
        getByText("Voortgang opslaan").props.style as never
      ) as {
        color?: string;
      };
      expect(linkTextStyle.color).toBe(theme.primaryText);

      const linkBtn = getByLabelText("Voortgang opslaan");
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

  test("marks notice seen and navigates to /settings/backup when tapping 'Voortgang opslaan'", async () => {
    const { getByLabelText, queryByTestId } = await render(<DashboardScreen />);

    await fireEvent.press(getByLabelText("Voortgang opslaan"));
    expect(mockMarkBackupNoticeSeenAndDirty).toHaveBeenCalledTimes(1);
    expect(queryByTestId("dashboard-backup-upgrade-notice")).toBeNull();
    expect(mockPush).toHaveBeenCalledWith("/settings/backup");
  });

  describe("beta build that needs a reinstall", () => {
    const originalEnv = process.env.EXPO_PUBLIC_APP_ENV;
    const originalOs = Platform.OS;

    beforeEach(() => {
      process.env.EXPO_PUBLIC_APP_ENV = "preview";
      Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
      mockIsBackupNoticeSeen.mockReturnValue(true);
    });

    afterEach(() => {
      process.env.EXPO_PUBLIC_APP_ENV = originalEnv;
      Object.defineProperty(Platform, "OS", { configurable: true, value: originalOs });
    });

    test("cannot be dismissed and stays after opening the backup screen", async () => {
      const { getByText, getByLabelText, queryByLabelText } = await render(<DashboardScreen />);

      expect(getByText(BETA_REINSTALL_WARNING_NL)).toBeTruthy();
      expect(queryByLabelText("Melding sluiten")).toBeNull();
      await fireEvent.press(getByLabelText("Voortgang opslaan"));
      expect(mockPush).toHaveBeenCalledWith("/settings/backup");
      expect(getByText(BETA_REINSTALL_WARNING_NL)).toBeTruthy();
    });

    test("only disappears for a linked file once its content was verified", async () => {
      const link = { uri: "content://x", name: "x.json", signature: null, writtenAtMs: null };
      useAppStore.setState({ linkedProgressFile: { ...link, error: "unverified" } });
      const view = await render(<DashboardScreen />);
      expect(view.getByText(BETA_REINSTALL_WARNING_NL)).toBeTruthy();

      useAppStore.setState({
        linkedProgressFile: { ...link, signature: "s", writtenAtMs: 1, error: null },
      });
      await view.rerender(<DashboardScreen />);
      expect(view.queryByTestId("dashboard-backup-upgrade-notice")).toBeNull();
    });

    test("disappears after a verified export", async () => {
      useAppStore.setState({ lastManualExportAtMs: 1700000000000 });
      const { queryByTestId } = await render(<DashboardScreen />);
      expect(queryByTestId("dashboard-backup-upgrade-notice")).toBeNull();
    });
  });
});
