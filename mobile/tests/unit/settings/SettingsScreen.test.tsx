import * as WebBrowser from "expo-web-browser";
import { act, fireEvent, render } from "@testing-library/react-native";
import { LEGAL_URLS, SOURCE_URLS } from "../../../src/core/config/legalUrls";
import SettingsScreen from "../../../src/features/settings/SettingsScreen";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("lucide-react-native", () => ({
  AlertTriangle: () => null,
  ArrowLeft: () => null,
  BookOpen: () => null,
  ChevronRight: () => null,
  CloudUpload: () => null,
  ExternalLink: () => null,
  FileText: () => null,
  Info: () => null,
  LifeBuoy: () => null,
  MessageSquarePlus: () => null,
  Scale: () => null,
  ShieldCheck: () => null,
  Smartphone: () => null,
}));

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
const mockSyncSentryActivation = jest.fn();
const mockNeedsRestartForCrashReporting = jest.fn(() => false);
const mockRetryFailed = jest.fn().mockResolvedValue(undefined);

jest.mock("../../../src/core/db/repositories", () => ({
  feedbackRepository: {
    setShakeEnabled: (...args: unknown[]) => mockSetShakeEnabled(...args),
    setCrashReportingEnabled: (...args: unknown[]) => mockSetCrashReportingEnabled(...args),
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
    useAppStore.setState({
      legalAccepted: true,
      feedbackShakeEnabled: true,
      crashReportingEnabled: false,
      pendingFeedbackCount: 0,
      failedFeedbackCount: 0,
      feedbackModalRequestSeq: 0,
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
});
