import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import WelcomeBackScreen from "../../../src/features/onboarding/WelcomeBackScreen";
import { useRenewedPath } from "../../helpers/renewedPath";
import { SCRIPT_LESSONS } from "../../../src/features/alphabet/engine/scriptCurriculum";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

const mockResetProgressAndDeleteBackup = jest.fn();
const mockMarkProgressBackupDirty = jest.fn();
jest.mock("../../../src/core/backup/progressBackupService", () => ({
  resetProgressAndDeleteBackup: () => mockResetProgressAndDeleteBackup(),
  markProgressBackupDirty: () => mockMarkProgressBackupDirty(),
}));

const mockReleaseFile = jest.fn();
let mockLinkedUri: string | null = null;
jest.mock("../../../src/core/backup/linkedProgressFile", () => ({
  releaseUnlinkedFile: (uri: string) => mockReleaseFile(uri),
}));

const mockApplyImport = jest.fn();
const mockSafetyCopy = jest.fn();
jest.mock("../../../src/core/backup/progressBackupTransfer", () => ({
  applyProgressImport: (payload: unknown) => mockApplyImport(payload),
  getSafetyCopyCandidate: () => mockSafetyCopy(),
}));

const mockSetWelcomeBackPending = jest.fn();
let mockPathNotice = false;
const mockGetAllWithProgress = jest.fn();
const mockGetAllResults = jest.fn(() => ({}));
const mockGetActiveSessionSummaries = jest.fn(() => []);
const mockGetScriptLessonProgress = jest.fn(() => ({}));
const mockIsScriptPhaseSkipped = jest.fn(() => false);
const mockGetVocabularyBreakdown = jest.fn(() => ({
  learningCount: 5,
  reviewCount: 4,
  almostMasteredCount: 0,
  masteredCount: 3,
  dueNowCount: 2,
  newCount: 100,
}));
const mockGetScriptLearnedCount = jest.fn(() => 0);

jest.mock("../../../src/core/db/repositories", () => ({
  reminderRepository: {
    getState: () => ({
      preset: "off",
      offerCount: 0,
      lastOfferedAtMs: null,
      isOfferClosed: false,
    }),
  },
  saveOfferRepository: { getState: () => ({ shownCount: 0, lastShownAtMs: null }) },
  progressBackupRepository: {
    setWelcomeBackPending: (pending: boolean) => mockSetWelcomeBackPending(pending),
    getRestoredSnapshotAtMs: () => new Date(2025, 0, 5, 21, 40).getTime(),
    getBackupEnabled: () => true,
    getLastSyncedAtMs: () => null,
    isBackupNoticeSeen: () => false,
    getLastManualExportAtMs: () => null,
    getLinkedProgressFile: () => (mockLinkedUri ? { uri: mockLinkedUri } : null),
  },
  learningStartRepository: {
    isNoticePending: () => mockPathNotice,
    getStartPhaseId: () => null,
  },
  lessonRepository: {
    getAllWithProgress: () => mockGetAllWithProgress(),
  },
  examRepository: {
    getAllResults: () => mockGetAllResults(),
    getActiveSessionSummaries: () => mockGetActiveSessionSummaries(),
  },
  studyContentRepository: {
    getOnboardingPreferences: () => ({ legalAcceptedAt: null }),
    getScriptLessonProgress: () => mockGetScriptLessonProgress(),
    getScriptRoundProgress: () => ({}),
    getLastCourseRound: () => null,
    isScriptPhaseSkipped: () => mockIsScriptPhaseSkipped(),
  },
  analyticsRepository: {
    getVocabularyBreakdown: () => mockGetVocabularyBreakdown(),
    getScriptLearnedCount: () => mockGetScriptLearnedCount(),
  },
  feedbackRepository: {
    getShakeEnabled: () => true,
    getCrashReportingEnabled: () => false,
  },
}));

const mockHydrateUserPreferencesFromDb = jest.fn();
jest.mock("../../../src/core/preferences/userPreferencesActions", () => ({
  hydrateUserPreferencesFromDb: () => mockHydrateUserPreferencesFromDb(),
}));

const mockSyncUserStatsFromDb = jest.fn();
jest.mock("../../../src/engine/tracker", () => ({
  syncUserStatsFromDb: () => mockSyncUserStatsFromDb(),
}));

const mockResolveLearningProgress = jest.fn();
jest.mock("../../../src/engine/learningProgress", () => ({
  resolveLearningProgress: (...args: unknown[]) => mockResolveLearningProgress(...args),
}));

jest.mock("../../../src/features/feedback/engine/sentrySetup", () => ({
  syncSentryActivation: jest.fn(),
}));

describe("WelcomeBackScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSafetyCopy.mockReturnValue({ status: "error", error: "read_failed" });
    mockGetAllWithProgress.mockReturnValue([
      { id: "lesson_03_slomo", orderIndex: 1, titleNl: "Begroeten", chapterState: "passed" },
      {
        id: "lesson_04_iqartho",
        orderIndex: 2,
        titleNl: "Ouders, oom & opa",
        chapterState: "unlocked",
      },
    ]);
    mockResolveLearningProgress.mockReturnValue({
      primaryAction: {
        kind: "lesson",
        lesson: { id: "lesson_04_iqartho", orderIndex: 2, titleNl: "Ouders, oom & opa" },
      },
    });
    useAppStore.setState({
      totalXp: 340,
      currentStreak: 0,
      legalAccepted: true,
      cloudBackupEnabled: false,
      cloudBackupLastSyncedAtMs: 1700000000000,
    });
  });

  test("offers the replaced progress before everything is wiped", async () => {
    const payload = { exportedAtMs: 1 };
    mockSafetyCopy.mockReturnValue({
      status: "ready",
      payload,
      summary: { exportedAtMs: 1700000000000, totalXp: 120, lessonsCompleted: 4, examsPassed: 1 },
    });
    mockApplyImport.mockReturnValue("restored");
    mockSyncUserStatsFromDb.mockImplementation(() => useAppStore.setState({ totalXp: 120 }));
    const { getByTestId, getByText } = await render(<WelcomeBackScreen />);

    await fireEvent.press(getByTestId("welcome-back-reset-trigger"));
    expect(getByText(/120 XP, 4 lessen, 1 toets behaald/)).toBeTruthy();
    await fireEvent.press(getByTestId("welcome-back-restore-previous"));

    expect(mockApplyImport).toHaveBeenCalledWith(payload);
    expect(getByText("120 XP behaald")).toBeTruthy();
    expect(mockResetProgressAndDeleteBackup).not.toHaveBeenCalled();
    mockSyncUserStatsFromDb.mockReset();
  });

  test("renders official Serto greeting, resume point, and 2-tile row without streak pill when streak is 0", async () => {
    const { getByTestId, getByText, queryByTestId, queryByText } = await render(
      <WelcomeBackScreen />
    );

    expect(getByText(/ܒܫܰܝܢܐ/)).toBeTruthy();
    expect(getByText("Welkom terug")).toBeTruthy();
    expect(getByText(/^Niveau \d+: /)).toBeTruthy();
    expect(getByText("Verder bij: Les 2: Ouders, oom & opa")).toBeTruthy();
    expect(getByText("Woorden")).toBeTruthy();
    expect(getByText("Hoofdstuk")).toBeTruthy();
    expect(getByTestId("welcome-back-stats-row").props.children).toHaveLength(2);
    expect(queryByTestId("welcome-back-streak-pill")).toBeNull();
    expect(queryByText(/reeks/i)).toBeNull();
  });

  test("renders streak pill in header with 2 stat tiles and completed-course fallback when all chapters passed", async () => {
    useAppStore.setState({ totalXp: 1500, currentStreak: 7 });
    mockResolveLearningProgress.mockReturnValue({
      primaryAction: { kind: "completed" },
    });

    const { getByTestId, getByText } = await render(<WelcomeBackScreen />);

    expect(getByTestId("welcome-back-streak-pill")).toBeTruthy();
    expect(getByText("7 dagen reeks")).toBeTruthy();
    expect(getByTestId("welcome-back-stats-row").props.children).toHaveLength(2);
    expect(getByText("Alle hoofdstukken afgerond. Klaar om te herhalen.")).toBeTruthy();
  });

  test("does not claim that every chapter is done when some were skipped", async () => {
    mockResolveLearningProgress.mockReturnValue({
      primaryAction: { kind: "completed", skippedChapters: 14, resumedChapters: 0 },
    });
    const { getByText, queryByText } = await render(<WelcomeBackScreen />);
    expect(getByText("Cursus voltooid. Klaar om te herhalen.")).toBeTruthy();
    expect(queryByText(/Alle hoofdstukken/)).toBeNull();
  });

  test("renders action-oriented Part 1 resume text and short script stat labels", async () => {
    mockGetAllWithProgress.mockReturnValue([
      { id: "lesson_03_slomo", orderIndex: 1, titleNl: "Begroeten", chapterState: "locked" },
    ]);
    mockGetVocabularyBreakdown.mockReturnValue({
      learningCount: 0,
      reviewCount: 0,
      almostMasteredCount: 0,
      masteredCount: 0,
      dueNowCount: 0,
      newCount: 100,
    });
    mockGetScriptLearnedCount.mockReturnValue(14);
    mockGetScriptLessonProgress.mockReturnValue({
      script_01_letters_a: { status: "completed", bestScore: 100, updatedAt: 1000 },
      script_02_letters_b: { status: "completed", bestScore: 95, updatedAt: 2000 },
      script_03_letters_c: { status: "completed", bestScore: 90, updatedAt: 3000 },
    });
    mockResolveLearningProgress.mockReturnValue({
      primaryAction: {
        kind: "script_lesson",
        lesson: { id: "script_04_joining_forms", order: 4, titleNl: "Verbindingsvormen" },
      },
    });
    useAppStore.setState({ totalXp: 120, currentStreak: 1 });

    const { getByTestId, getByText } = await render(<WelcomeBackScreen />);

    expect(getByText("1 dag reeks")).toBeTruthy();
    expect(getByText("Verder bij: Deel 1, schriftles 4 van 6")).toBeTruthy();
    expect(getByText("Letters")).toBeTruthy();
    expect(getByText("Schriftlessen")).toBeTruthy();
    expect(getByTestId("welcome-back-stats-row").props.children).toHaveLength(2);
  });

  test("shows until which moment progress was restored", async () => {
    const { getByTestId } = await render(<WelcomeBackScreen />);
    expect(getByTestId("welcome-back-restored-until").props.children).toMatch(
      /^Hersteld tot en met .*21:40$/
    );
  });

  test("continuing clears welcome_back_pending without marking backup dirty and opens the path", async () => {
    const { getByTestId, getByText } = await render(<WelcomeBackScreen />);
    expect(getByText("Ga verder waar je gebleven was").props.numberOfLines).toBeUndefined();

    await fireEvent.press(getByTestId("welcome-back-continue-btn"));

    expect(mockSetWelcomeBackPending).toHaveBeenCalledWith(false);
    expect(mockMarkProgressBackupDirty).not.toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)/learn");
  });

  test("never shows zero chapters to a learner whose old chapters no longer count", async () => {
    mockGetAllWithProgress.mockReturnValue([
      { id: "path_01", orderIndex: 1, titleNl: "Begroeten", chapterState: "unlocked" },
    ]);
    mockGetScriptLessonProgress.mockReturnValueOnce(
      Object.fromEntries(
        SCRIPT_LESSONS.map(({ id }) => [id, { status: "completed", bestScore: 90, updatedAt: 1 }])
      )
    );
    mockGetVocabularyBreakdown.mockReturnValueOnce({
      learningCount: 5,
      reviewCount: 4,
      almostMasteredCount: 0,
      masteredCount: 3,
      dueNowCount: 2,
      newCount: 100,
    });
    useRenewedPath();
    try {
      const { getByText, queryByText } = await render(<WelcomeBackScreen />);
      expect(getByText("Schriftlessen")).toBeTruthy();
      expect(getByText("6")).toBeTruthy();
      expect(queryByText("Hoofdstukken")).toBeNull();
    } finally {
      jest.restoreAllMocks();
    }
  });

  test("goes to the notice about the renewed path first, but only after consent", async () => {
    useRenewedPath();
    mockPathNotice = true;
    try {
      const withConsent = await render(<WelcomeBackScreen />);
      expect(withConsent.queryByText(/Verder bij/)).toBeNull();
      expect(withConsent.queryByText("Ga verder waar je gebleven was")).toBeNull();
      expect(withConsent.getByText("Verder leren")).toBeTruthy();
      await fireEvent.press(withConsent.getByTestId("welcome-back-continue-btn"));
      expect(mockReplace.mock.calls).toEqual([["/path-renewed"]]);
      await withConsent.unmount();

      mockReplace.mockClear();
      useAppStore.setState({ legalAccepted: false });
      const withoutConsent = await render(<WelcomeBackScreen />);
      await fireEvent.press(withoutConsent.getByTestId("welcome-back-continue-btn"));
      expect(mockReplace.mock.calls).toEqual([["/onboarding"]]);
    } finally {
      mockPathNotice = false;
      jest.restoreAllMocks();
    }
  });

  test("asks for missing consent before the learner goes on", async () => {
    useAppStore.setState({ legalAccepted: false });
    const { getByTestId } = await render(<WelcomeBackScreen />);
    await fireEvent.press(getByTestId("welcome-back-continue-btn"));
    expect(mockSetWelcomeBackPending).toHaveBeenCalledWith(false);
    expect(mockReplace.mock.calls).toEqual([["/onboarding"]]);
  });

  test("XP without a finished lesson goes on at the first script lesson on the path", async () => {
    mockResolveLearningProgress.mockReturnValue({
      primaryAction: {
        kind: "script_lesson",
        lesson: { id: "script_01_letters_a", order: 1, titleNl: "Letters" },
      },
    });
    const { getByTestId, getByText } = await render(<WelcomeBackScreen />);
    expect(getByText("Verder bij: Deel 1, schriftles 1 van 6")).toBeTruthy();
    await fireEvent.press(getByTestId("welcome-back-continue-btn"));
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)/learn");
  });

  test.each([
    ["a finished course", () => ({ primaryAction: { kind: "completed" } })],
    ["no next step", () => ({ primaryAction: null })],
    [
      "an unreadable summary",
      () => {
        throw new Error("database locked");
      },
    ],
  ])("%s has no active card on the path, so it opens the start tab", async (_name, resolve) => {
    jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockResolveLearningProgress.mockImplementation(resolve);
    const { getByTestId, getByText, queryByText } = await render(<WelcomeBackScreen />);
    expect(getByText("Verder leren")).toBeTruthy();
    expect(queryByText("Ga verder waar je gebleven was")).toBeNull();
    await fireEvent.press(getByTestId("welcome-back-continue-btn"));
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
  });

  test("Opnieuw beginnen opens confirmation sheet and resets progress + Zustand cleanly on confirm", async () => {
    useAppStore.getState().setOnboardingDraft({
      stepIndex: 3,
      profile: "reader",
      isReturning: true,
      dailyGoal: "calm",
      examLevel: "normal",
      optedSilentOnMicStep: false,
    });
    const { getByTestId } = await render(<WelcomeBackScreen />);

    await fireEvent.press(getByTestId("welcome-back-reset-trigger"));
    await fireEvent.press(getByTestId("welcome-back-reset-confirm"));

    expect(mockResetProgressAndDeleteBackup).toHaveBeenCalledTimes(1);
    expect(mockHydrateUserPreferencesFromDb).toHaveBeenCalledTimes(1);
    expect(mockSyncUserStatsFromDb).toHaveBeenCalledTimes(1);
    const state = useAppStore.getState();
    expect(state.legalAccepted).toBe(false);
    expect(state.onboardingDraft).toBeNull();
    expect(state.cloudBackupEnabled).toBe(true);
    expect(state.cloudBackupLastSyncedAtMs).toBeNull();
    expect(mockReplace).toHaveBeenCalledWith("/onboarding");
  });

  test("a failed reset keeps the linked file, a successful one gives up access afterwards", async () => {
    mockLinkedUri = "content://drive/1";
    mockReleaseFile.mockClear();
    mockReplace.mockClear();
    mockResetProgressAndDeleteBackup.mockImplementationOnce(() => {
      throw new Error("database locked");
    });
    const { getByTestId, getByText } = await render(<WelcomeBackScreen />);
    await fireEvent.press(getByTestId("welcome-back-reset-trigger"));
    await fireEvent.press(getByTestId("welcome-back-reset-confirm"));
    expect(mockReleaseFile).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(getByText(/kon niet worden gewist/)).toBeTruthy();

    // The real reset removes the link, so the address must have been read before it.
    mockResetProgressAndDeleteBackup.mockImplementationOnce(() => {
      mockLinkedUri = null;
    });
    await fireEvent.press(getByTestId("welcome-back-reset-trigger"));
    await fireEvent.press(getByTestId("welcome-back-reset-confirm"));
    expect(mockReleaseFile).toHaveBeenCalledWith("content://drive/1");
    expect(mockReplace).toHaveBeenCalledWith("/onboarding");
  });

  test("uses the shared bottom dock with a quiet reset action", async () => {
    const { getByTestId } = await render(<WelcomeBackScreen />);

    const dock = StyleSheet.flatten(getByTestId("welcome-back-bottom-dock").props.style);
    expect(dock.borderTopWidth).toBe(StyleSheet.hairlineWidth);
    const reset = StyleSheet.flatten(getByTestId("welcome-back-reset-trigger").props.style);
    expect(reset).toMatchObject({ backgroundColor: "transparent", borderWidth: 0 });
  });

  test("hides the zero chapters tile on a renewed path when script was skipped via exam", async () => {
    useRenewedPath();
    mockGetVocabularyBreakdown.mockReturnValueOnce({
      learningCount: 5,
      reviewCount: 4,
      almostMasteredCount: 0,
      masteredCount: 3,
      dueNowCount: 2,
      newCount: 100,
    });
    mockGetAllWithProgress.mockReturnValue([
      { id: "path_01", orderIndex: 1, titleNl: "Begroeten", chapterState: "available" },
    ]);
    mockIsScriptPhaseSkipped.mockReturnValue(true);
    mockGetScriptLessonProgress.mockReturnValue({});
    const { getByText, queryByText } = await render(<WelcomeBackScreen />);

    expect(getByText("12")).toBeTruthy();
    expect(getByText("Woorden")).toBeTruthy();
    expect(queryByText("Hoofdstukken")).toBeNull();
    expect(queryByText("Schriftlessen")).toBeNull();
    jest.restoreAllMocks();
  });
});
