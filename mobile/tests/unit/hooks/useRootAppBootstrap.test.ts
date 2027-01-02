import { AppState, Platform } from "react-native";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { useRootAppBootstrap } from "../../../src/hooks/useRootAppBootstrap";
import { useAppStore } from "../../../src/store/useAppStore";

const mockPreloadSounds = jest.fn();
const mockReleaseSounds = jest.fn();
jest.mock("../../../src/engine/feedbackSounds", () => ({
  preloadFeedbackSounds: () => mockPreloadSounds(),
  releaseFeedbackSounds: () => mockReleaseSounds(),
}));

const order: string[] = [];
const mockInitDb = jest.fn(() => {
  order.push("db");
  return Promise.resolve();
});
const mockPurgeTemp = jest.fn(() => {
  order.push("purge");
});
const mockSyncUserStats = jest.fn(() => {
  order.push("stats");
});
const mockHydrateUserPreferences = jest.fn(() => {
  order.push("preferences");
});
const mockApplyDevExperience = jest.fn();
const mockInitFeedback = jest.fn(() => {
  order.push("feedback_init");
});
const mockStartNetSync = jest.fn(() => {
  order.push("feedback_net_start");
});
const mockStopNetSync = jest.fn();
const mockFlushPending = jest.fn().mockResolvedValue(undefined);
const mockSetQueueListener = jest.fn();
const mockSyncSentry = jest.fn();
const mockRemoveAppState = jest.fn();
let appStateHandler: ((state: string) => void) | null = null;

const mockConsumeFreshDbFlag = jest.fn(() => false);
const mockConsumeContentSyncError = jest.fn<unknown, []>(() => null);
const mockCaptureContentSyncError = jest.fn();
const mockReconcileBackupOnStartup = jest.fn<
  {
    restoredFromBackup: boolean;
    showWelcomeBack: boolean;
    backupEnabled: boolean;
    lastSyncedAtMs: number | null;
  },
  [boolean?]
>(() => ({
  restoredFromBackup: false,
  showWelcomeBack: false,
  backupEnabled: true,
  lastSyncedAtMs: null,
}));
const mockSyncProgressBackupSnapshot = jest.fn<number | null, [unknown?]>(() => null);

const mockResetProgressBackupRuntimeState = jest.fn();

jest.mock("../../../src/db/client", () => ({
  initializeDatabase: () => mockInitDb(),
  consumeFreshDatabaseImportFlag: () => mockConsumeFreshDbFlag(),
  consumeContentSyncError: () => mockConsumeContentSyncError(),
}));

jest.mock("../../../src/core/backup/progressBackupService", () => ({
  reconcileBackupOnStartup: (wasFresh: boolean) => mockReconcileBackupOnStartup(wasFresh),
  setBackupWriteStatusListener: (listener: unknown) => mockSetListener("write", listener),
  setAfterSyncListener: (listener: unknown) => mockSetListener("afterSync", listener),
  resetProgressBackupRuntimeState: () => mockResetProgressBackupRuntimeState(),
  syncProgressBackupSnapshot: (opts: unknown) => mockSyncProgressBackupSnapshot(opts),
}));

const mockReadReminder = jest.fn(() => ({ preset: "evening" }));
let mockLastSyncedAtMs: number | null = null;
const mockSetListener = jest.fn();
const mockSyncLinkedFile = jest.fn().mockResolvedValue(undefined);
jest.mock("../../../src/core/backup/linkedProgressFile", () => ({
  setLinkedFileListener: (listener: unknown) => mockSetListener("link", listener),
  syncLinkedProgressFile: () => mockSyncLinkedFile(),
}));

jest.mock("../../../src/dev/applyDevExperience", () => ({
  applyDevExperienceOnStartup: () => mockApplyDevExperience(),
}));

jest.mock("../../../src/core/preferences/userPreferencesActions", () => ({
  hydrateUserPreferencesFromDb: () => mockHydrateUserPreferences(),
}));

jest.mock("../../../src/core/utils/tempRecordingCleanup", () => ({
  purgeOrphanedTempRecordings: () => mockPurgeTemp(),
}));

const mockStopTimeZone = jest.fn();
const mockStartTimeZone = jest.fn(() => {
  order.push("time_zone");
  return mockStopTimeZone;
});
jest.mock("../../../src/core/utils/localTimeZone", () => ({
  startLocalTimeZoneSync: () => mockStartTimeZone(),
}));

jest.mock("../../../src/engine/learningPathTransition", () => ({
  chooseLearningPath: () => order.push("path_choice"),
  runLearningPathTransition: () => order.push("path_transition"),
}));

jest.mock("../../../src/engine/tracker", () => ({
  syncUserStatsFromDb: () => mockSyncUserStats(),
}));

jest.mock("../../../src/core/db/repositories", () => ({
  reminderRepository: { getState: () => mockReadReminder() },
  saveOfferRepository: { getState: () => ({ shownCount: 0, lastShownAtMs: null }) },
  studyContentRepository: {
    getOnboardingPreferences: () => ({
      scriptAutoPlayAudio: false,
      scriptSpeakingMode: "all",
      legalAcceptedAt: "2026-01-01T00:00:00Z",
    }),
  },
  feedbackRepository: {
    getCrashReportingEnabled: () => true,
    getShakeEnabled: () => false,
  },
  progressBackupRepository: {
    isBackupNoticeSeen: () => false,
    isWelcomeBackPending: () => false,
    getBackupEnabled: () => true,
    getLastSyncedAtMs: () => mockLastSyncedAtMs,
    getLastManualExportAtMs: () => null,
    getLinkedProgressFile: () => null,
  },
}));

jest.mock("../../../src/features/feedback/engine/feedbackSyncService", () => ({
  feedbackSyncService: {
    setQueueStatusListener: (...args: unknown[]) => mockSetQueueListener(...args),
    initializeStartup: () => mockInitFeedback(),
    startNetworkSync: () => mockStartNetSync(),
    stopNetworkSync: () => mockStopNetSync(),
    flushPending: () => mockFlushPending(),
  },
}));

const mockStopReminders = jest.fn();
const mockStartReminders = jest.fn(() => {
  order.push("reminders");
  return mockStopReminders;
});
jest.mock("../../../src/features/reminders/engine/reminderSync", () => ({
  startReminderSync: () => mockStartReminders(),
}));

jest.mock("../../../src/features/feedback/engine/sentrySetup", () => ({
  syncSentryActivation: (...args: unknown[]) => mockSyncSentry(...args),
  captureContentSyncError: (failure: unknown) => mockCaptureContentSyncError(failure),
}));

describe("useRootAppBootstrap", () => {
  beforeEach(() => {
    order.length = 0;
    appStateHandler = null;
    jest.clearAllMocks();
    mockApplyDevExperience.mockReturnValue(null);
    useAppStore.setState({ legalAccepted: false });
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, handler) => {
      appStateHandler = handler as (state: string) => void;
      return { remove: mockRemoveAppState };
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("runs startup sequence in order, hydrates store, refreshes on foreground, and cleans up listeners", async () => {
    const { result, unmount } = await renderHook(() => useRootAppBootstrap());

    await waitFor(() => {
      expect(result.current.dbReady).toBe(true);
    });

    expect(mockSyncLinkedFile).toHaveBeenCalledTimes(1);
    expect(order).toEqual([
      "time_zone",
      "purge",
      "db",
      "path_choice",
      "path_transition",
      "preferences",
      "stats",
      "reminders",
      "feedback_init",
      "feedback_net_start",
    ]);
    expect(useAppStore.getState().legalAccepted).toBe(true);
    expect(mockSyncSentry).toHaveBeenCalledWith(true, true);
    expect(mockFlushPending).toHaveBeenCalledTimes(1);

    mockSyncUserStats.mockClear();
    mockFlushPending.mockClear();
    await act(async () => {
      appStateHandler?.("active");
    });
    expect(mockSyncUserStats).toHaveBeenCalledTimes(1);
    expect(mockFlushPending).toHaveBeenCalledTimes(1);

    await unmount();
    for (const name of ["write", "afterSync", "link"]) {
      expect(mockSetListener).toHaveBeenCalledWith(name, expect.any(Function));
      expect(mockSetListener.mock.calls.filter((call) => call[0] === name).pop()?.[1]).toBeNull();
    }
    expect(mockRemoveAppState).toHaveBeenCalledTimes(1);
    expect(mockStopNetSync).toHaveBeenCalledTimes(1);
    expect(mockStartReminders).toHaveBeenCalledTimes(1);
    expect(mockStopReminders).toHaveBeenCalledTimes(1);
    expect(mockStopTimeZone).toHaveBeenCalledTimes(1);
  });

  it("loads the feedback sounds after the first screen, and not after leaving", async () => {
    jest.useFakeTimers();
    useAppStore.setState({ soundEffects: true });
    try {
      const first = await renderHook(() => useRootAppBootstrap());
      await act(async () => jest.advanceTimersByTimeAsync(0));
      expect(first.result.current.dbReady).toBe(true);
      expect(mockPreloadSounds).not.toHaveBeenCalled();
      await act(async () => jest.advanceTimersByTimeAsync(2_000));
      expect(mockPreloadSounds).toHaveBeenCalledTimes(1);
      await first.unmount();

      const second = await renderHook(() => useRootAppBootstrap());
      await act(async () => jest.advanceTimersByTimeAsync(0));
      await second.unmount();
      await jest.advanceTimersByTimeAsync(2_000);
      expect(mockPreloadSounds).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it("keeps the feedback sounds loaded only while they are on", async () => {
    jest.useFakeTimers();
    try {
      useAppStore.setState({ soundEffects: true });
      const { unmount } = await renderHook(() => useRootAppBootstrap());
      await act(async () => jest.advanceTimersByTimeAsync(2_000));
      mockReleaseSounds.mockClear();
      await act(async () => useAppStore.setState({ soundEffects: false }));
      expect(mockReleaseSounds).toHaveBeenCalledTimes(1);
      mockPreloadSounds.mockClear();
      await act(async () => useAppStore.setState({ soundEffects: true }));
      // The Settings row plays a sample at once, which a release would cut off.
      expect(mockReleaseSounds).toHaveBeenCalledTimes(1);
      await act(async () => jest.advanceTimersByTimeAsync(2_000));
      expect(mockPreloadSounds).toHaveBeenCalledTimes(1);
      await unmount();
      expect(mockReleaseSounds).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it("reports hydration separately, so taps wait when stored flags cannot be read", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const healthy = await renderHook(() => useRootAppBootstrap());
    await waitFor(() => expect(healthy.result.current.storeHydrated).toBe(true));
    expect(useAppStore.getState().reminder.preset).toBe("evening");
    await healthy.unmount();

    mockReadReminder.mockImplementationOnce(() => {
      throw new Error("locked");
    });
    const broken = await renderHook(() => useRootAppBootstrap());
    await waitFor(() => expect(broken.result.current.dbReady).toBe(true));
    expect(broken.result.current.storeHydrated).toBe(false);
  });

  it("reports a failed content update only after the consent flags are known", async () => {
    const failure = { step: "upsert", fromVersion: 34, toVersion: 35, error: new Error("full") };
    mockConsumeContentSyncError.mockReturnValueOnce(failure);

    const { result, unmount } = await renderHook(() => useRootAppBootstrap());
    await waitFor(() => expect(result.current.dbReady).toBe(true));

    expect(mockCaptureContentSyncError).toHaveBeenCalledTimes(1);
    expect(mockCaptureContentSyncError).toHaveBeenCalledWith(failure);
    expect(mockCaptureContentSyncError.mock.invocationCallOrder[0]).toBeGreaterThan(
      mockSyncSentry.mock.invocationCallOrder[0]
    );
    await unmount();
  });

  it("takes the content update error out of memory even when the flags cannot be read", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    mockConsumeContentSyncError.mockReturnValueOnce({ step: "read", error: new Error("x") });
    mockReadReminder.mockImplementationOnce(() => {
      throw new Error("locked");
    });

    const { result, unmount } = await renderHook(() => useRootAppBootstrap());
    await waitFor(() => expect(result.current.dbReady).toBe(true));

    expect(mockConsumeContentSyncError).toHaveBeenCalledTimes(1);
    expect(mockCaptureContentSyncError).not.toHaveBeenCalled();
    await unmount();
  });

  it("skips a second preference hydration when the dev seed already hydrated", async () => {
    mockApplyDevExperience.mockReturnValueOnce({ totalXp: 0 });

    const { result, unmount } = await renderHook(() => useRootAppBootstrap());
    await waitFor(() => {
      expect(result.current.dbReady).toBe(true);
    });

    expect(mockHydrateUserPreferences).not.toHaveBeenCalled();
    await unmount();
  });

  it("sets dbError when database initialization fails and recovers on retryInit", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    mockInitDb.mockRejectedValueOnce(new Error("boom"));

    const { result } = await renderHook(() => useRootAppBootstrap());
    await waitFor(() => {
      expect(result.current.dbError).toBe(true);
    });

    await act(async () => {
      result.current.retryInit();
    });
    await waitFor(() => {
      expect(result.current.dbReady).toBe(true);
      expect(result.current.dbError).toBe(false);
    });
  });

  it("hydrates backup state, resets runtime state on dev seed, and syncs TRUNCATE backup on background", async () => {
    mockLastSyncedAtMs = 1700000001000;
    mockReconcileBackupOnStartup.mockReturnValueOnce({
      restoredFromBackup: true,
      showWelcomeBack: true,
      backupEnabled: true,
      lastSyncedAtMs: 1700000001000,
    });
    mockSyncProgressBackupSnapshot.mockReturnValueOnce(1700000009000);

    const { result, unmount } = await renderHook(() => useRootAppBootstrap());
    await waitFor(() => {
      expect(result.current.dbReady).toBe(true);
    });

    expect(useAppStore.getState().cloudBackupEnabled).toBe(true);
    expect(useAppStore.getState().cloudBackupLastSyncedAtMs).toBe(1700000001000);

    await act(async () => {
      appStateHandler?.("background");
    });

    expect(mockSyncProgressBackupSnapshot).toHaveBeenCalledWith({ checkpointMode: "TRUNCATE" });
    expect(useAppStore.getState().cloudBackupLastSyncedAtMs).toBe(1700000009000);

    await unmount();
    mockLastSyncedAtMs = null;
  });

  it("never reports a device copy as switched on in the web build", async () => {
    const originalOs = Platform.OS;
    (Platform as { OS: string }).OS = "web";
    try {
      const { result, unmount } = await renderHook(() => useRootAppBootstrap());
      await waitFor(() => expect(result.current.dbReady).toBe(true));
      expect(useAppStore.getState().cloudBackupEnabled).toBe(false);
      await unmount();
    } finally {
      (Platform as { OS: string }).OS = originalOs;
    }
  });
});
