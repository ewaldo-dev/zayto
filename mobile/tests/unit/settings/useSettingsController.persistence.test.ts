import { act, renderHook } from "@testing-library/react-native";
import { useSettingsController } from "../../../src/features/settings/hooks/useSettingsController";
import { useAppStore } from "../../../src/store/useAppStore";

const mockUpdateUserPreferences = jest.fn();
const mockMic = {
  state: "granted" as "idle" | "requesting" | "granted" | "denied",
  canAskAgain: true,
  request: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  openSettings: jest.fn(),
};

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { version: "1.0.0" } },
}));

jest.mock("../../../src/hooks/useMicPermission", () => ({
  useMicPermission: () => mockMic,
}));

jest.mock("../../../src/core/preferences/userPreferencesActions", () => ({
  updateUserPreferences: (...args: unknown[]) => mockUpdateUserPreferences(...args),
}));

jest.mock("../../../src/core/db/repositories", () => ({
  feedbackRepository: {
    setShakeEnabled: jest.fn(),
    setCrashReportingEnabled: jest.fn(),
  },
}));

jest.mock("../../../src/engine/audio", () => ({
  suraytAudio: {
    stop: jest.fn(),
  },
}));

jest.mock("../../../src/core/utils/openExternalUrl", () => ({
  openThemedExternalUrl: jest.fn(),
}));

jest.mock("../../../src/features/feedback/engine/feedbackSyncService", () => ({
  feedbackSyncService: {
    retryFailed: jest.fn(async () => undefined),
  },
}));

jest.mock("../../../src/features/feedback/engine/sentrySetup", () => ({
  needsRestartForCrashReporting: jest.fn(() => false),
  syncSentryActivation: jest.fn(() => true),
}));

describe("useSettingsController preference persistence failures", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockMic.state = "granted";
    mockMic.canAskAgain = true;
    mockMic.request.mockResolvedValue({ granted: true, canAskAgain: true });
    useAppStore.setState({
      scriptSpeakingMode: "silent",
      reviewSilentMode: false,
      scriptAutoPlayAudio: false,
      themeMode: "light",
    });
  });

  test("keeps the speaking sheet open when a direct write fails and allows retry", async () => {
    mockUpdateUserPreferences.mockReturnValueOnce(false);
    const { result } = await renderHook(() => useSettingsController());
    await act(async () => {
      result.current.openSpeakingSheet();
    });

    await act(async () => {
      await result.current.handleSelectSpeakingMode("all");
    });
    expect(result.current.speakingSheetOpen).toBe(true);
    expect(useAppStore.getState().scriptSpeakingMode).toBe("silent");

    mockUpdateUserPreferences.mockImplementationOnce(() => {
      useAppStore.getState().applyUserPreferences({ scriptSpeakingMode: "all" });
      return true;
    });
    await act(async () => {
      await result.current.handleSelectSpeakingMode("all");
    });
    expect(result.current.speakingSheetOpen).toBe(false);
    expect(useAppStore.getState().scriptSpeakingMode).toBe("all");
  });

  test("keeps the sheet open when persisting after microphone permission fails", async () => {
    mockMic.state = "denied";
    mockUpdateUserPreferences.mockReturnValue(false);
    const { result } = await renderHook(() => useSettingsController());
    await act(async () => {
      result.current.openSpeakingSheet();
    });

    await act(async () => {
      await result.current.handleSelectSpeakingMode("focus");
    });

    expect(mockMic.request).toHaveBeenCalledTimes(1);
    expect(result.current.speakingSheetOpen).toBe(true);
    expect(useAppStore.getState().scriptSpeakingMode).toBe("silent");
    expect(mockUpdateUserPreferences).toHaveBeenLastCalledWith({ scriptSpeakingMode: "focus" });
  });

  test("hides the revoked microphone notice while silent mode pauses speaking", async () => {
    mockMic.state = "denied";
    useAppStore.setState({ scriptSpeakingMode: "all", reviewSilentMode: false });
    const { result } = await renderHook(() => useSettingsController());
    expect(result.current.micRevokedNotice).toBe(true);
    await act(async () => useAppStore.setState({ reviewSilentMode: true }));
    expect(result.current.micRevokedNotice).toBe(false);
  });
});
