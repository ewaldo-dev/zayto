import React from "react";
import { StyleSheet, Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import DashboardScreen from "../../../src/features/dashboard/DashboardScreen";
import { useAppStore } from "../../../src/store/useAppStore";
import { useBesidePath } from "../../helpers/besidePath";
import { useRenewedPath } from "../../helpers/renewedPath";

const mockCreateElement = React.createElement;
const mockText = Text;

let mockIsScriptPassed = false;
const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockLearnerProfile = "beginner";
let mockPrimaryKind = "script_lesson";
const NO_PRACTICE = { missedWordIds: [] as string[], reviewCount: 0, reviewLoad: 0 };
let mockPractice = NO_PRACTICE;
const mockIsBackupNoticeSeen = jest.fn(() => false);
const mockIsWelcomeBackPending = jest.fn(() => false);
const mockIsNoticePending = jest.fn(() => false);
let mockConsentAt: string | null = "2026-12-01T00:00:00.000Z";

jest.mock("expo-router", () => ({
  useIsFocused: () => true,
  useFocusEffect: () => undefined,
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: React.ReactNode }) => children,
}));

jest.mock("../../../src/core/backup/progressBackupService", () => ({
  markBackupNoticeSeenAndDirty: jest.fn(),
}));

jest.mock("../../../src/core/db/repositories", () => ({
  learningStartRepository: { isNoticePending: () => mockIsNoticePending() },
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
    practice: mockPractice,
    wordOfTheDay: null,
    scriptPhase: {
      completedCount: 1,
      totalCount: 6,
      lessons: [{ state: "locked", lesson: { targetOrderSyriac: [...Array(60).keys()] } }],
      isPhaseFullyPassed: mockIsScriptPassed,
      isSkipped: false,
      isPassed: false,
      isPhaseExamEarly: true,
    },
    onboardingPrefs: {
      completed: true,
      legalAcceptedAt: mockConsentAt,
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
    mockPrimaryKind = "script_lesson";
    mockPractice = NO_PRACTICE;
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

  describe("the notice about the renewed path", () => {
    beforeEach(() => mockIsNoticePending.mockReturnValue(true));
    afterEach(() => {
      mockIsNoticePending.mockReturnValue(false);
      mockConsentAt = "2026-12-01T00:00:00.000Z";
      jest.restoreAllMocks();
    });

    test("opens instead of Start, without showing Start first", async () => {
      useRenewedPath();
      const view = await render(<DashboardScreen />);
      expect(mockReplace.mock.calls).toEqual([["/path-renewed"]]);
      expect(view.toJSON()).toBeNull();
    });

    test("waits for Welkom terug and for consent", async () => {
      useRenewedPath();
      mockIsWelcomeBackPending.mockReturnValue(true);
      const first = await render(<DashboardScreen />);
      await first.unmount();
      mockIsWelcomeBackPending.mockReturnValue(false);
      mockConsentAt = null;
      await render(<DashboardScreen />);
      expect(mockReplace.mock.calls).toEqual([["/welcome-back"], ["/onboarding"]]);
    });

    test("never shows on the live path", async () => {
      await render(<DashboardScreen />);
      expect(mockReplace).not.toHaveBeenCalled();
    });
  });

  test("renders the tiles and the practice row above the hero, in thumb reach", async () => {
    mockPrimaryKind = "lesson";
    mockPractice = { missedWordIds: ["w_1", "w_2", "w_3"], reviewCount: 0, reviewLoad: 0 };
    const { toJSON } = await render(<DashboardScreen />);
    const serialized = JSON.stringify(toJSON());

    const order = [
      "dashboard-progress-bento",
      "Dagdoel",
      "dashboard-course-marker",
      "Oefen je 3 fouten",
      "dashboard-hero-marker",
      "dashboard-backup-upgrade-notice",
    ].map((marker) => serialized.indexOf(marker));

    expect(order[0]).toBeGreaterThan(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  test("keeps the alphabet shortcuts of a new script learner under the hero", async () => {
    const { toJSON } = await render(<DashboardScreen />);
    const serialized = JSON.stringify(toJSON());

    expect(serialized.indexOf("Alfabetoverzicht (22 letters)")).toBeGreaterThan(
      serialized.indexOf("dashboard-hero-marker")
    );
  });

  test("beside the conversations the greeting waits for its letters", async () => {
    const greetings = /\u0712\u072a|\u072b\u0720/;
    const draw = async () => {
      const view = await render(<DashboardScreen />);
      const text = JSON.stringify(view.toJSON());
      await view.unmount();
      return text;
    };
    mockPrimaryKind = "lesson";
    expect(await draw()).toMatch(greetings);
    useBesidePath();
    expect(await draw()).not.toMatch(greetings);
    mockIsScriptPassed = true;
    expect(await draw()).toMatch(greetings);
    mockIsScriptPassed = false;
    jest.restoreAllMocks();
  });

  test("one practice row starts the mistakes round, without a dictionary tile", async () => {
    mockPrimaryKind = "lesson";
    mockPractice = { missedWordIds: ["w_1", "w_2"], reviewCount: 12, reviewLoad: 1.2 };
    const { getByText, queryByText, toJSON } = await render(<DashboardScreen />);
    expect(queryByText("Woordenboek")).toBeNull();
    expect(queryByText("Herhaal 12 kaarten")).toBeNull();
    const serialized = JSON.stringify(toJSON());
    expect(serialized.indexOf("Oefen je 2 fouten")).toBeGreaterThan(
      serialized.indexOf("dashboard-progress-bento")
    );
    await fireEvent.press(getByText("Oefen je 2 fouten"));
    expect(mockPush.mock.calls).toEqual([
      [{ pathname: "/review-session", params: { mode: "missed", words: "w_1,w_2" } }],
    ]);
  });

  test("a fast double tap on the practice row opens one round", async () => {
    mockPrimaryKind = "lesson";
    mockPractice = { missedWordIds: ["w_1"], reviewCount: 0, reviewLoad: 0 };
    const { getByText } = await render(<DashboardScreen />);
    await fireEvent.press(getByText("Oefen je fout"));
    await fireEvent.press(getByText("Oefen je fout"));
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  test("a heavier planned round takes the same row", async () => {
    mockPractice = { missedWordIds: ["w_1"], reviewCount: 12, reviewLoad: 6 };
    const { getByText, queryByText } = await render(<DashboardScreen />);
    expect(queryByText(/fout/)).toBeNull();
    await fireEvent.press(getByText("Herhaal 12 kaarten"));
    expect(mockPush.mock.calls).toEqual([
      [{ pathname: "/review-session", params: { mode: "due" } }],
    ]);
  });

  test("nothing to practise leaves no row", async () => {
    const { queryByText } = await render(<DashboardScreen />);
    expect(queryByText(/^(Oefen|Herhaal)/)).toBeNull();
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

  test("leaves some air above the top bar", async () => {
    const view = await render(<DashboardScreen />);

    expect(JSON.stringify(view.toJSON())).toContain('"paddingTop":14');
  });

  test("keeps >= 44x44pt Settings hit area inside safe bounds without overlap", async () => {
    const { getByLabelText } = await render(<DashboardScreen />);
    const settingsBtn = getByLabelText("Instellingen");

    const style = StyleSheet.flatten(settingsBtn.props.style as never) as {
      width?: number;
      height?: number;
    };
    const slop = settingsBtn.props.hitSlop as { top: number; bottom: number; left: number };

    expect((style.width ?? 0) + slop.left * 2).toBeGreaterThanOrEqual(44);
    expect((style.height ?? 0) + slop.top + slop.bottom).toBeGreaterThanOrEqual(44);
  });
});
