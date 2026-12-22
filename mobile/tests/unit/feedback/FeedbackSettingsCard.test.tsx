import { Linking } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";
import { LEGAL_URLS } from "../../../src/core/config/legalUrls";
import { FeedbackSettingsCard } from "../../../src/features/feedback/components/FeedbackSettingsCard";
import { useAppStore } from "../../../src/store/useAppStore";

jest.mock("lucide-react-native", () => ({
  AlertTriangle: () => null,
  CloudUpload: () => null,
  MessageSquarePlus: () => null,
  ShieldCheck: () => null,
  Smartphone: () => null,
}));

const mockSetShakeEnabled = jest.fn();
const mockSetCrashReportingEnabled = jest.fn();
const mockSyncSentryActivation = jest.fn();
const mockNeedsRestartForCrashReporting = jest.fn(() => false);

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
    retryFailed: jest.fn().mockResolvedValue(undefined),
  },
}));

describe("FeedbackSettingsCard", () => {
  beforeEach(() => {
    mockSetShakeEnabled.mockReset();
    mockSetCrashReportingEnabled.mockReset();
    mockSyncSentryActivation.mockReset().mockReturnValue(true);
    mockNeedsRestartForCrashReporting.mockReset().mockReturnValue(false);
    useAppStore.setState({
      legalAccepted: true,
      feedbackShakeEnabled: true,
      crashReportingEnabled: false,
      pendingFeedbackCount: 0,
      failedFeedbackCount: 0,
    });
  });

  test("persists crash reporting opt-in and opt-out and renders under-16 reminder", async () => {
    const { getByLabelText, getByText } = await render(<FeedbackSettingsCard />);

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
    const { getByLabelText, getByText } = await render(<FeedbackSettingsCard />);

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

    const { getByLabelText } = await render(<FeedbackSettingsCard />);
    await fireEvent(getByLabelText("Anonieme crashrapporten"), "valueChange", true);
    expect(useAppStore.getState().crashReportingEnabled).toBe(false);
    expect(mockSyncSentryActivation).not.toHaveBeenCalled();

    useAppStore.setState({ crashReportingEnabled: true });
    mockSetCrashReportingEnabled.mockImplementationOnce(() => {
      throw new Error("disk full");
    });
    await fireEvent(getByLabelText("Anonieme crashrapporten"), "valueChange", false);
    expect(useAppStore.getState().crashReportingEnabled).toBe(false);
    expect(mockSyncSentryActivation).toHaveBeenCalledWith(true, false);

    warnSpy.mockRestore();
  });

  test("opens privacy policy, terms of use, and support URLs", async () => {
    const openUrlSpy = jest.spyOn(Linking, "openURL").mockResolvedValue(true as never);
    const { getByText } = await render(<FeedbackSettingsCard />);

    await fireEvent.press(getByText("Privacyverklaring"));
    await fireEvent.press(getByText("Voorwaarden"));
    await fireEvent.press(getByText("Ondersteuning"));

    expect(openUrlSpy).toHaveBeenCalledWith(LEGAL_URLS.privacyPolicy);
    expect(openUrlSpy).toHaveBeenCalledWith(LEGAL_URLS.termsOfUse);
    expect(openUrlSpy).toHaveBeenCalledWith(LEGAL_URLS.support);

    openUrlSpy.mockRestore();
  });
});
