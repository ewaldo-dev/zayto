import { AppState, type AppStateStatus } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { LEGAL_URLS, SOURCE_URLS } from "../../../src/core/config/legalUrls";
import SettingsScreen from "../../../src/features/settings/SettingsScreen";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("lucide-react-native", () => ({
  AlertTriangle: () => null,
  ArrowLeft: () => null,
  BookOpen: () => null,
  Check: () => null,
  ChevronRight: () => null,
  CloudUpload: () => null,
  ExternalLink: () => null,
  FileText: () => null,
  Info: () => null,
  LifeBuoy: () => null,
  MessageSquarePlus: () => null,
  Mic: () => null,
  MicOff: () => null,
  Scale: () => null,
  Settings: () => null,
  ShieldCheck: () => null,
  Smartphone: () => null,
  Volume2: () => null,
  VolumeX: () => null,
  X: () => null,
}));

jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return {
    ...actual,
    SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { version: "1.0.0" } },
}));

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
    replace: mockReplace,
    canGoBack: () => true,
  }),
}));

const mockSetShakeEnabled = jest.fn();
const mockSetCrashReportingEnabled = jest.fn();
const mockSaveOnboardingPreferences = jest.fn();
const mockGetRecordingPermissionsAsync = jest.fn();
const mockRequestRecordingPermissionsAsync = jest.fn();
const mockSyncSentryActivation = jest.fn();
const mockNeedsRestartForCrashReporting = jest.fn(() => false);
const mockRetryFailed = jest.fn().mockResolvedValue(undefined);

jest.mock("expo-audio", () => ({
  getRecordingPermissionsAsync: (...args: unknown[]) => mockGetRecordingPermissionsAsync(...args),
  requestRecordingPermissionsAsync: (...args: unknown[]) =>
    mockRequestRecordingPermissionsAsync(...args),
}));

jest.mock("../../../src/core/db/repositories", () => ({
  feedbackRepository: {
    setShakeEnabled: (...args: unknown[]) => mockSetShakeEnabled(...args),
    setCrashReportingEnabled: (...args: unknown[]) => mockSetCrashReportingEnabled(...args),
  },
  studyContentRepository: {
    saveOnboardingPreferences: (...args: unknown[]) => mockSaveOnboardingPreferences(...args),
  },
}));

jest.mock("../../../src/features/feedback/engine/sentrySetup", () => ({
  syncSentryActivation: (...args: unknown[]) => mockSyncSentryActivation(...args),
  needsRestartForCrashReporting: () => mockNeedsRestartForCrashReporting(),
}));

jest.mock("../../../src/features/feedback/engine/feedbackSyncService", () => ({
  feedbackSyncService: {
    retryFailed: (...args: unknown[]) => mockRetryFailed(...args),
  },
}));

describe("SettingsScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSyncSentryActivation.mockReturnValue(true);
    mockNeedsRestartForCrashReporting.mockReturnValue(false);
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
    mockRequestRecordingPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
    useAppStore.setState({
      legalAccepted: true,
      feedbackShakeEnabled: true,
      crashReportingEnabled: false,
      pendingFeedbackCount: 0,
      failedFeedbackCount: 0,
      feedbackModalRequestSeq: 0,
      scriptSpeakingMode: "silent",
      scriptSpeakingEnabled: false,
      scriptAutoPlayAudio: false,
      reviewSilentMode: false,
    });
  });

  test("persists crash reporting opt-in and opt-out and renders under-16 reminder", async () => {
    const { getByLabelText, getByText } = await render(<SettingsScreen />);

    expect(
      getByText("Ben je jonger dan 16 jaar? Vraag eerst toestemming aan een ouder of verzorger.")
    ).toBeTruthy();

    await fireEvent(getByLabelText("Anonieme crashrapporten"), "valueChange", true);
    expect(useAppStore.getState().crashReportingEnabled).toBe(true);
    expect(mockSetCrashReportingEnabled).toHaveBeenCalledWith(true);
    expect(mockSyncSentryActivation).toHaveBeenCalledWith(true, true);

    mockSyncSentryActivation.mockReturnValueOnce(false);
    await fireEvent(getByLabelText("Anonieme crashrapporten"), "valueChange", false);
    expect(useAppStore.getState().crashReportingEnabled).toBe(false);
    expect(mockSetCrashReportingEnabled).toHaveBeenCalledWith(false);
    expect(mockSyncSentryActivation).toHaveBeenCalledWith(true, false);
  });

  test("shows restart notice when toggling crash reporting back on after closing SDK", async () => {
    const { getByLabelText, getByText } = await render(<SettingsScreen />);

    mockSyncSentryActivation.mockReturnValueOnce(false);
    mockNeedsRestartForCrashReporting.mockReturnValueOnce(true);
    await fireEvent(getByLabelText("Anonieme crashrapporten"), "valueChange", true);

    expect(
      getByText("Volledige crashrapportage is actief na opnieuw opstarten van de app.")
    ).toBeTruthy();
  });

  test("avoids store desync on opt-in DB failure and still opts out in memory on opt-out failure", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockSetCrashReportingEnabled.mockImplementationOnce(() => {
      throw new Error("disk full");
    });

    const { getByLabelText } = await render(<SettingsScreen />);
    await fireEvent(getByLabelText("Anonieme crashrapporten"), "valueChange", true);
    expect(useAppStore.getState().crashReportingEnabled).toBe(false);
    expect(mockSyncSentryActivation).not.toHaveBeenCalled();

    await act(async () => {
      useAppStore.setState({ crashReportingEnabled: true });
    });
    mockSetCrashReportingEnabled.mockImplementationOnce(() => {
      throw new Error("disk full");
    });
    await fireEvent(getByLabelText("Anonieme crashrapporten"), "valueChange", false);
    expect(useAppStore.getState().crashReportingEnabled).toBe(false);
    expect(mockSyncSentryActivation).toHaveBeenCalledWith(true, false);

    warnSpy.mockRestore();
  });

  test("avoids store desync when shake feedback DB persistence fails", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockSetShakeEnabled.mockImplementationOnce(() => {
      throw new Error("disk full");
    });

    const { getByLabelText } = await render(<SettingsScreen />);
    await fireEvent(getByLabelText("Schudden voor feedback"), "valueChange", false);
    expect(useAppStore.getState().feedbackShakeEnabled).toBe(true);
    expect(mockSetShakeEnabled).toHaveBeenCalledWith(false);
    expect(warnSpy).toHaveBeenCalledTimes(1);

    warnSpy.mockRestore();
  });

  test("opens privacy policy, terms of use, and support URLs via in-app browser", async () => {
    const { getByText } = await render(<SettingsScreen />);

    await fireEvent.press(getByText("Privacyverklaring"));
    await fireEvent.press(getByText("Gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Ondersteuning"));

    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      LEGAL_URLS.privacyPolicy,
      expect.any(Object)
    );
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      LEGAL_URLS.termsOfUse,
      expect.any(Object)
    );
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      LEGAL_URLS.support,
      expect.any(Object)
    );
  });

  test("navigates to about and licenses sub-screens, opens feedback modal, and shows version", async () => {
    const { getByText } = await render(<SettingsScreen />);

    expect(getByText("Zayto versie 1.0.0")).toBeTruthy();

    await fireEvent.press(getByText("Feedback of fout melden"));
    expect(useAppStore.getState().feedbackModalRequestSeq).toBe(1);

    await fireEvent.press(getByText("Over Zayto en bronnen"));
    expect(mockPush).toHaveBeenCalledWith("/settings/about");

    await fireEvent.press(getByText("Open-source licenties"));
    expect(mockPush).toHaveBeenCalledWith("/settings/licenses");

    const githubLabel = "Broncode op GitHub";
    const githubSublabel = "Zayto is open source";
    expect(getByText(githubLabel)).toBeTruthy();
    expect(getByText(githubSublabel)).toBeTruthy();
    expect(githubLabel + githubSublabel).not.toMatch(/[\u00b7\u2014]/);

    await fireEvent.press(getByText(githubLabel));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      SOURCE_URLS.githubRepo,
      expect.any(Object)
    );
  });

  test("renders offline queue banners and retries failed submissions", async () => {
    useAppStore.setState({ pendingFeedbackCount: 2, failedFeedbackCount: 1 });
    const { getByText } = await render(<SettingsScreen />);

    expect(getByText("2 meldingen wachten op internet")).toBeTruthy();
    expect(getByText("1 melding kon niet worden verstuurd")).toBeTruthy();

    await fireEvent.press(getByText("Opnieuw"));
    expect(mockRetryFailed).toHaveBeenCalledTimes(1);
  });

  test("renders Leren en audio section and toggles auto-play audio safely", async () => {
    const { getByLabelText, getByText } = await render(<SettingsScreen />);

    expect(getByText("Leren en audio")).toBeTruthy();
    expect(getByText("Meespreken")).toBeTruthy();
    expect(getByText("Stil oefenen (zonder microfoon)")).toBeTruthy();

    await fireEvent(getByLabelText("Geluid automatisch afspelen"), "valueChange", true);
    expect(mockSaveOnboardingPreferences).toHaveBeenCalledWith({ scriptAutoPlayAudio: true });
    expect(useAppStore.getState().scriptAutoPlayAudio).toBe(true);

    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockSaveOnboardingPreferences.mockImplementationOnce(() => {
      throw new Error("disk full");
    });
    await fireEvent(getByLabelText("Geluid automatisch afspelen"), "valueChange", false);
    expect(useAppStore.getState().scriptAutoPlayAudio).toBe(true);
    warnSpy.mockRestore();
  });

  test("requests OS mic permission when enabling speaking, clears reviewSilentMode, and saves DB-first", async () => {
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
    mockRequestRecordingPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
    useAppStore.setState({ scriptSpeakingMode: "silent", reviewSilentMode: true });

    const { getByText, queryByText } = await render(<SettingsScreen />);
    await waitFor(() => {
      expect(mockGetRecordingPermissionsAsync).toHaveBeenCalledTimes(1);
    });

    await fireEvent.press(getByText("Meespreken"));
    expect(getByText("Alle tekens en woorden")).toBeTruthy();
    expect(
      getByText("Hardop nazeggen helpt je sneller onthouden. 100% privé op je toestel.")
    ).toBeTruthy();

    await fireEvent.press(getByText("Alle tekens en woorden"));
    await waitFor(() => {
      expect(mockRequestRecordingPermissionsAsync).toHaveBeenCalledTimes(1);
      expect(mockSaveOnboardingPreferences).toHaveBeenCalledWith({ scriptSpeakingMode: "all" });
      expect(useAppStore.getState().scriptSpeakingMode).toBe("all");
      expect(useAppStore.getState().reviewSilentMode).toBe(false);
      expect(
        queryByText("Hardop nazeggen helpt je sneller onthouden. 100% privé op je toestel.")
      ).toBeNull();
    });
  });

  test("keeps silent mode and splits denied copy between recoverable and permanently denied states", async () => {
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
    mockRequestRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });

    const { getByText, queryByText } = await render(<SettingsScreen />);
    await waitFor(() => {
      expect(mockGetRecordingPermissionsAsync).toHaveBeenCalledTimes(1);
    });

    await fireEvent.press(getByText("Meespreken"));
    await fireEvent.press(getByText("Focus"));

    await waitFor(() => {
      expect(
        getByText(
          "Microfoontoegang is nog niet verleend. Tik nogmaals op een spreekstand om de vraag opnieuw te openen."
        )
      ).toBeTruthy();
      expect(queryByText("Open instellingen")).toBeNull();
      expect(useAppStore.getState().scriptSpeakingMode).toBe("silent");
    });

    mockRequestRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });
    await fireEvent.press(getByText("Focus"));

    await waitFor(() => {
      expect(getByText("Microfoontoegang staat uit in je toestelinstellingen.")).toBeTruthy();
      expect(getByText("Open instellingen")).toBeTruthy();
      expect(useAppStore.getState().scriptSpeakingMode).toBe("silent");
    });
  });

  test("clears reviewSilentMode on re-selecting active speaking mode and switches to silent without prompt", async () => {
    useAppStore.setState({ scriptSpeakingMode: "all", reviewSilentMode: true });
    const { getByText, getByRole } = await render(<SettingsScreen />);
    await waitFor(() => {
      expect(mockGetRecordingPermissionsAsync).toHaveBeenCalledTimes(1);
    });

    await fireEvent.press(getByText("Meespreken"));
    await fireEvent.press(getByRole("radio", { name: /Alle tekens en woorden/ }));
    await waitFor(() => {
      expect(useAppStore.getState().reviewSilentMode).toBe(false);
    });

    await fireEvent.press(getByText("Meespreken"));
    await fireEvent.press(getByText("Stil oefenen"));
    await waitFor(() => {
      expect(mockSaveOnboardingPreferences).toHaveBeenLastCalledWith({
        scriptSpeakingMode: "silent",
      });
      expect(useAppStore.getState().scriptSpeakingMode).toBe("silent");
    });
    expect(mockRequestRecordingPermissionsAsync).not.toHaveBeenCalled();
  });

  test("shows recovery banner with Open instellingen when speaking is on but OS mic is permanently denied", async () => {
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });
    useAppStore.setState({ scriptSpeakingMode: "all" });

    const { getByText } = await render(<SettingsScreen />);
    await waitFor(() => {
      expect(getByText("Microfoontoegang staat uit in je toestelinstellingen.")).toBeTruthy();
      expect(getByText("Open instellingen")).toBeTruthy();
    });
  });

  test("clears pendingSpeakingMode when returning from OS settings without grant, and applies it when granted", async () => {
    let appStateHandler: ((state: AppStateStatus) => void) | null = null;
    const appStateSpy = jest
      .spyOn(AppState, "addEventListener")
      .mockImplementation((_event, handler) => {
        appStateHandler = handler as (state: AppStateStatus) => void;
        return { remove: jest.fn() };
      });

    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });
    useAppStore.setState({ scriptSpeakingMode: "silent" });

    const { getByText } = await render(<SettingsScreen />);
    await waitFor(() => {
      expect(appStateHandler).not.toBeNull();
    });

    // Open sheet and select "Focus" while permanently denied -> stores pending mode
    await fireEvent.press(getByText("Meespreken"));
    await fireEvent.press(getByText("Focus"));
    expect(useAppStore.getState().scriptSpeakingMode).toBe("silent");

    // Return from OS settings still denied -> pendingSpeakingMode is cleared
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });
    await act(async () => {
      appStateHandler?.("active");
      await Promise.resolve();
    });

    // Later OS grant without re-selecting should NOT unexpectedly apply the cleared pending mode
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
    await act(async () => {
      appStateHandler?.("active");
      await Promise.resolve();
    });
    expect(useAppStore.getState().scriptSpeakingMode).toBe("silent");
    expect(mockSaveOnboardingPreferences).not.toHaveBeenCalled();

    appStateSpy.mockRestore();
  });
});
