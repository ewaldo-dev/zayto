import { AppState, type AppStateStatus } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { LEGAL_URLS, SOURCE_URLS } from "../../../src/core/config/legalUrls";
import {
  PREFERENCE_PAUSED_HINT_NL,
  PREFERENCE_PAUSED_STATUS_NL,
  SCRIPT_MODE_SCOPE_HINT_NL,
  SCRIPT_MODE_SCOPE_SUBLABEL_NL,
} from "../../../src/core/config/learningPreferencesCopy";
import { SPEAKING_PRIVACY_HINT_NL } from "../../../src/core/config/speakingModeOptions";
import SettingsScreen from "../../../src/features/settings/SettingsScreen";
import { useAppStore } from "../../../src/store/useAppStore";

const mockCanOpenManualStoreReview = jest.fn(() => true);
const mockOpenManualStoreReview = jest.fn<Promise<boolean>, [unknown?]>(async () => true);

jest.mock("../../../src/features/store-review/engine/storeReviewService", () => ({
  canOpenManualStoreReview: () => mockCanOpenManualStoreReview(),
  openManualStoreReview: (colors?: unknown) => mockOpenManualStoreReview(colors),
  getStoreReviewBranding: () => ({
    storeName: "Google Play",
    inStorePhrase: "in Google Play",
    ctaTitle: "Beoordeel Zayto in Google Play",
    ctaSubtitle: "Helpt anderen om deze gratis Surayt-app te vinden",
  }),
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
let mockSearchParams: { focus?: string } = {};

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
    replace: mockReplace,
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockSearchParams,
}));

const mockSetShakeEnabled = jest.fn();
const mockSetCrashReportingEnabled = jest.fn();
const mockSaveUserPreferences = jest.fn();
const mockSetBackupEnabled = jest.fn();
const mockMarkBackupNoticeSeen = jest.fn();
const mockSetBackupLastSyncedAtMs = jest.fn();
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
  progressBackupRepository: {
    setBackupEnabled: (...args: unknown[]) => mockSetBackupEnabled(...args),
    markBackupNoticeSeen: (...args: unknown[]) => mockMarkBackupNoticeSeen(...args),
    setLastSyncedAtMs: (...args: unknown[]) => mockSetBackupLastSyncedAtMs(...args),
  },
  userPreferencesRepository: {
    saveUserPreferences: (...args: unknown[]) => mockSaveUserPreferences(...args),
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

function collectText(node: unknown): string[] {
  if (typeof node === "string") return [node];
  const children = (node as { children?: unknown[] } | null)?.children;
  if (!Array.isArray(children)) return [];
  return children.flatMap((child) => collectText(child));
}

describe("SettingsScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams = {};
    mockSyncSentryActivation.mockReturnValue(true);
    mockNeedsRestartForCrashReporting.mockReturnValue(false);
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
    mockRequestRecordingPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
    mockCanOpenManualStoreReview.mockReturnValue(true);
    mockOpenManualStoreReview.mockResolvedValue(true);
    mockSaveUserPreferences.mockReset();
    mockSaveUserPreferences.mockImplementation((preferences: unknown) => preferences);
    useAppStore.setState({
      legalAccepted: true,
      cloudBackupEnabled: true,
      cloudBackupLastSyncedAtMs: null,
      feedbackShakeEnabled: true,
      crashReportingEnabled: false,
      pendingFeedbackCount: 0,
      failedFeedbackCount: 0,
      feedbackModalRequestSeq: 0,
      scriptMode: "dual",
      reviewSilentMode: false,
      scriptSpeakingMode: "all",
      scriptAutoPlayAudio: false,
      dictionarySortMode: "curriculum",
      dictionaryFilter: "all",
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

  test("renders Leervoorkeuren section copy and row order", async () => {
    const { getByText } = await render(<SettingsScreen />);

    expect(getByText("Leervoorkeuren")).toBeTruthy();
    expect(getByText("Stil oefenen")).toBeTruthy();
    expect(getByText("Slaat luister- en spreekvragen over; dempt auto-audio")).toBeTruthy();
    expect(getByText("Meespreken")).toBeTruthy();
    expect(getByText("Alle tekens en woorden")).toBeTruthy();
    expect(getByText("Geluid automatisch afspelen")).toBeTruthy();
    expect(getByText("Leest nieuwe letters in het schrift automatisch voor")).toBeTruthy();
    expect(getByText("Schrift in lessen")).toBeTruthy();
    expect(getByText(`Serto + Latijn. ${SCRIPT_MODE_SCOPE_SUBLABEL_NL}.`)).toBeTruthy();

    const section = getByText("Leervoorkeuren").parent?.parent?.parent?.parent;
    expect(section).not.toBeNull();
    const sectionText = collectText(section).join("\n");
    const orderedLabels = [
      "Stil oefenen",
      "Meespreken",
      "Geluid automatisch afspelen",
      "Schrift in lessen",
    ];
    let searchFrom = 0;
    for (const label of orderedLabels) {
      const index = sectionText.indexOf(label, searchFrom);
      expect(index).toBeGreaterThanOrEqual(searchFrom);
      searchFrom = index + label.length;
    }
  });

  test("toggles Stil oefenen via the preference action and leaves store unchanged on failure", async () => {
    const { getByLabelText } = await render(<SettingsScreen />);

    await fireEvent(getByLabelText("Stil oefenen"), "valueChange", true);
    expect(mockSaveUserPreferences).toHaveBeenCalledWith(
      expect.objectContaining({ reviewSilentMode: true })
    );
    expect(useAppStore.getState().reviewSilentMode).toBe(true);

    await fireEvent(getByLabelText("Stil oefenen"), "valueChange", false);
    expect(useAppStore.getState().reviewSilentMode).toBe(false);

    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockSaveUserPreferences.mockImplementationOnce(() => {
      throw new Error("disk full");
    });
    await fireEvent(getByLabelText("Stil oefenen"), "valueChange", true);
    expect(useAppStore.getState().reviewSilentMode).toBe(false);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  test("disables Meespreken and auto-play rows while Stil oefenen is on and shows stored values", async () => {
    useAppStore.setState({
      reviewSilentMode: true,
      scriptSpeakingMode: "focus",
      scriptAutoPlayAudio: true,
    });
    const { getByLabelText, getByText, getAllByText, queryByText } = await render(
      <SettingsScreen />
    );

    expect(getByText("Focus (kernklanken en woorden)")).toBeTruthy();
    expect(getAllByText(PREFERENCE_PAUSED_STATUS_NL)).toHaveLength(2);
    expect(PREFERENCE_PAUSED_STATUS_NL).toBe("Gepauzeerd door stil oefenen");

    const speakRow = getByLabelText("Meespreken. Focus (kernklanken en woorden)");
    expect(speakRow.props.accessibilityState).toEqual({ disabled: true });
    expect(speakRow.props.accessibilityHint).toBe(PREFERENCE_PAUSED_HINT_NL);
    expect(PREFERENCE_PAUSED_HINT_NL).toBe("Zet eerst stil oefenen uit om dit aan te passen");

    const autoPlayRow = getByLabelText("Geluid automatisch afspelen");
    expect(autoPlayRow.props.value).toBe(true);
    expect(autoPlayRow.props.disabled).toBe(true);
    expect(autoPlayRow.props.accessibilityState).toEqual({ disabled: true });
    expect(autoPlayRow.props.accessibilityHint).toBe(PREFERENCE_PAUSED_HINT_NL);

    await fireEvent.press(speakRow);
    expect(queryByText(SPEAKING_PRIVACY_HINT_NL)).toBeNull();

    await fireEvent(autoPlayRow, "valueChange", false);
    expect(mockSaveUserPreferences).not.toHaveBeenCalled();
    expect(useAppStore.getState().scriptAutoPlayAudio).toBe(true);
  });

  test("toggles auto-play audio and leaves store unchanged on failure", async () => {
    const { getByLabelText } = await render(<SettingsScreen />);

    await fireEvent(getByLabelText("Geluid automatisch afspelen"), "valueChange", true);
    expect(mockSaveUserPreferences).toHaveBeenCalledWith(
      expect.objectContaining({ scriptAutoPlayAudio: true })
    );
    expect(useAppStore.getState().scriptAutoPlayAudio).toBe(true);

    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockSaveUserPreferences.mockImplementationOnce(() => {
      throw new Error("disk full");
    });
    await fireEvent(getByLabelText("Geluid automatisch afspelen"), "valueChange", false);
    expect(useAppStore.getState().scriptAutoPlayAudio).toBe(true);
    warnSpy.mockRestore();
  });

  test("opens Schrift in lessen sheet, persists a selection, and keeps failures unchanged", async () => {
    const { getByText, queryByText } = await render(<SettingsScreen />);

    await fireEvent.press(getByText("Schrift in lessen"));
    expect(getByText(SCRIPT_MODE_SCOPE_HINT_NL)).toBeTruthy();
    expect(getByText("Alleen Serto")).toBeTruthy();

    await fireEvent.press(getByText("Alleen Serto"));
    await waitFor(() => {
      expect(queryByText(SCRIPT_MODE_SCOPE_HINT_NL)).toBeNull();
    });
    expect(mockSaveUserPreferences).toHaveBeenCalledWith(
      expect.objectContaining({ scriptMode: "serto_only" })
    );
    expect(useAppStore.getState().scriptMode).toBe("serto_only");
    expect(getByText(`Alleen Serto. ${SCRIPT_MODE_SCOPE_SUBLABEL_NL}.`)).toBeTruthy();

    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockSaveUserPreferences.mockImplementationOnce(() => {
      throw new Error("disk full");
    });
    await fireEvent.press(getByText("Schrift in lessen"));
    await fireEvent.press(getByText("Alleen Latijn"));
    expect(useAppStore.getState().scriptMode).toBe("serto_only");
    expect(queryByText(SCRIPT_MODE_SCOPE_HINT_NL)).not.toBeNull();
    warnSpy.mockRestore();
  });

  test("requests OS mic permission when enabling speaking and persists the mode", async () => {
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
    mockRequestRecordingPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
    useAppStore.setState({ scriptSpeakingMode: "silent", reviewSilentMode: false });

    const { getByText, queryByText } = await render(<SettingsScreen />);
    await waitFor(() => {
      expect(mockGetRecordingPermissionsAsync).toHaveBeenCalledTimes(1);
    });

    await fireEvent.press(getByText("Meespreken"));
    expect(getByText("Alle tekens en woorden")).toBeTruthy();
    expect(getByText(SPEAKING_PRIVACY_HINT_NL)).toBeTruthy();

    await fireEvent.press(getByText("Alle tekens en woorden"));
    await waitFor(() => {
      expect(mockRequestRecordingPermissionsAsync).toHaveBeenCalledTimes(1);
      expect(mockSaveUserPreferences).toHaveBeenCalledWith(
        expect.objectContaining({ scriptSpeakingMode: "all" })
      );
      expect(useAppStore.getState().scriptSpeakingMode).toBe("all");
      expect(queryByText(SPEAKING_PRIVACY_HINT_NL)).toBeNull();
    });
  });

  test("keeps silent mode and splits denied copy between recoverable and permanently denied states", async () => {
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
    mockRequestRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
    useAppStore.setState({ scriptSpeakingMode: "silent" });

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

  test("selects silent speaking mode without mic prompt and shows its summary", async () => {
    useAppStore.setState({ scriptSpeakingMode: "all", reviewSilentMode: false });
    const { getByText, queryByText } = await render(<SettingsScreen />);
    await waitFor(() => {
      expect(mockGetRecordingPermissionsAsync).toHaveBeenCalledTimes(1);
    });

    await fireEvent.press(getByText("Meespreken"));
    await fireEvent.press(getByText("Niet meespreken"));
    await waitFor(() => {
      expect(mockSaveUserPreferences).toHaveBeenCalledWith(
        expect.objectContaining({ scriptSpeakingMode: "silent" })
      );
      expect(useAppStore.getState().scriptSpeakingMode).toBe("silent");
      expect(getByText("Niet meespreken (zonder microfoon)")).toBeTruthy();
    });
    expect(mockRequestRecordingPermissionsAsync).not.toHaveBeenCalled();
    expect(queryByText(SPEAKING_PRIVACY_HINT_NL)).toBeNull();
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

  test("clears pendingSpeakingMode when returning from OS settings without grant, and does not apply it later", async () => {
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
    expect(mockSaveUserPreferences).not.toHaveBeenCalled();

    appStateSpy.mockRestore();
  });

  test("applies pending speaking mode after returning from OS settings with granted permission", async () => {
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

    await fireEvent.press(getByText("Meespreken"));
    await fireEvent.press(getByText("Focus"));
    expect(useAppStore.getState().scriptSpeakingMode).toBe("silent");
    expect(mockSaveUserPreferences).not.toHaveBeenCalled();

    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
    await act(async () => {
      appStateHandler?.("active");
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(mockSaveUserPreferences).toHaveBeenCalledWith(
        expect.objectContaining({ scriptSpeakingMode: "focus" })
      );
      expect(useAppStore.getState().scriptSpeakingMode).toBe("focus");
      expect(getByText("Focus (kernklanken en woorden)")).toBeTruthy();
    });

    appStateSpy.mockRestore();
  });

  test("shows manual store review CTA at top of Over Zayto when available and opens store on press", async () => {
    mockCanOpenManualStoreReview.mockReturnValue(true);
    const { getByText } = await render(<SettingsScreen />);

    const ctaTitle = "Beoordeel Zayto in Google Play";
    const ctaSubtitle = "Helpt anderen om deze gratis Surayt-app te vinden";
    expect(getByText(ctaTitle)).toBeTruthy();
    expect(getByText(ctaSubtitle)).toBeTruthy();

    const feedbackSectionText = collectText(
      getByText("Feedback en hulp").parent?.parent?.parent?.parent
    ).join("\n");
    expect(feedbackSectionText).not.toContain(ctaTitle);

    const aboutSectionText = collectText(
      getByText("Over Zayto").parent?.parent?.parent?.parent
    ).join("\n");
    expect(aboutSectionText.indexOf(ctaTitle)).toBeGreaterThan(-1);
    expect(aboutSectionText.indexOf(ctaTitle)).toBeLessThan(
      aboutSectionText.indexOf("Over Zayto en bronnen")
    );

    await fireEvent.press(getByText(ctaTitle));
    expect(mockOpenManualStoreReview).toHaveBeenCalledTimes(1);
    expect(mockOpenManualStoreReview).toHaveBeenCalledWith(
      expect.objectContaining({
        toolbarColor: expect.any(String),
        controlsColor: expect.any(String),
      })
    );
  });

  test("hides manual store review CTA when canOpenManualStoreReview returns false", async () => {
    mockCanOpenManualStoreReview.mockReturnValue(false);
    const { queryByText, getByText } = await render(<SettingsScreen />);

    expect(queryByText(/Beoordeel Zayto/i)).toBeNull();
    expect(getByText("Over Zayto en bronnen")).toBeTruthy();
  });

  test("renders settings sections with Over Zayto above Privacy en gegevens", async () => {
    const { toJSON } = await render(<SettingsScreen />);
    const screenText = collectText(toJSON()).join("\n");
    const orderedSections = [
      "Leervoorkeuren",
      "Feedback en hulp",
      "Over Zayto",
      "Privacy en gegevens",
    ];
    let searchFrom = 0;
    for (const section of orderedSections) {
      const index = screenText.indexOf(section, searchFrom);
      expect(index).toBeGreaterThanOrEqual(searchFrom);
      searchFrom = index + section.length;
    }
  });

  test("renders plain ON backup meta line, opens BackupInfoSheet from left column, and keeps Switch independent", async () => {
    const now = new Date();
    const todayTs = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 57, 0).getTime();
    useAppStore.setState({
      cloudBackupEnabled: true,
      cloudBackupLastSyncedAtMs: todayTs,
    });

    const { getByLabelText, getByRole, getByText, queryByLabelText, queryByTestId } = await render(
      <SettingsScreen />
    );

    expect(getByText("Back-up van voortgang", { includeHiddenElements: true })).toBeTruthy();
    expect(
      getByText(/Via je eigen (Google|iCloud)-back-up/, { includeHiddenElements: true })
    ).toBeTruthy();
    expect(queryByTestId("settings-backup-status-strip")).toBeNull();
    expect(getByText("Klaargezet vandaag 00:57", { includeHiddenElements: true })).toBeTruthy();
    expect(getByText("Hoe werkt dit?", { includeHiddenElements: true })).toBeTruthy();
    expect(queryByLabelText("Hoe werkt back-up van voortgang?")).toBeNull();
    expect(queryByTestId("backup-info-sheet")).toBeNull();

    const backupInfoTrigger = getByRole("button", { name: /Back-up van voortgang/ });
    await fireEvent.press(backupInfoTrigger);
    expect(getByText("Automatisch via je toestel")).toBeTruthy();
    expect(getByText("Alleen leervoortgang en voorkeuren")).toBeTruthy();
    expect(getByText("Uitzetten en offline leren")).toBeTruthy();

    await fireEvent(getByLabelText("Back-up van voortgang"), "valueChange", false);
    expect(useAppStore.getState().cloudBackupEnabled).toBe(false);
  });

  test("renders ON without snapshot and OFF state with Hoe werkt dit? link and no meta line", async () => {
    useAppStore.setState({
      cloudBackupEnabled: true,
      cloudBackupLastSyncedAtMs: null,
    });
    const { getByRole, getByText, queryByText, rerender } = await render(<SettingsScreen />);

    expect(
      getByText("Wordt klaargezet na je eerste les", { includeHiddenElements: true })
    ).toBeTruthy();
    expect(getByText("Hoe werkt dit?", { includeHiddenElements: true })).toBeTruthy();

    await act(async () => {
      useAppStore.setState({ cloudBackupEnabled: false });
    });
    await rerender(<SettingsScreen />);

    expect(
      getByText("Uitgeschakeld, blijft alleen op dit toestel", { includeHiddenElements: true })
    ).toBeTruthy();
    expect(
      queryByText("Wordt klaargezet na je eerste les", { includeHiddenElements: true })
    ).toBeNull();
    expect(getByText("Hoe werkt dit?", { includeHiddenElements: true })).toBeTruthy();
    expect(getByRole("button", { name: /Back-up van voortgang/ })).toBeTruthy();
  });

  test("closes BackupInfoSheet via SheetHeader close button", async () => {
    const { getByLabelText, getByRole, queryByText } = await render(<SettingsScreen />);

    await fireEvent.press(getByRole("button", { name: /Back-up van voortgang/ }));
    expect(queryByText("Automatisch via je toestel")).not.toBeNull();

    await fireEvent.press(getByLabelText("Sluiten"));
    await waitFor(() => {
      expect(queryByText("Automatisch via je toestel")).toBeNull();
    });
  });

  test("keeps backup highlight overlay non-interactive when focus=backup", async () => {
    jest.useFakeTimers();
    try {
      mockSearchParams = { focus: "backup" };
      const { getByTestId, getByText } = await render(<SettingsScreen />);

      const overlay = getByTestId("settings-backup-highlight-overlay");
      expect(overlay.props.pointerEvents).toBe("none");

      const privacySection = getByText("Privacy en gegevens").parent?.parent?.parent;
      if (privacySection) {
        await fireEvent(privacySection, "layout", {
          nativeEvent: { layout: { y: 420, x: 0, width: 320, height: 240 } },
        });
      }

      await act(async () => {
        jest.advanceTimersByTime(150);
      });
    } finally {
      jest.useRealTimers();
    }
  });
});
