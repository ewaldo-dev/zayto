import { Linking } from "react-native";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { DEFAULT_CRASH_REPORTING_ENABLED } from "../../../src/core/db/repositories/FeedbackRepository";
import { LEGAL_URLS, LEGAL_VERSION } from "../../../src/core/config/legalUrls";
import OnboardingScreen from "../../../src/features/onboarding/OnboardingScreen";

jest.mock("lucide-react-native", () => ({
  ArrowLeft: () => null,
  ArrowRight: () => null,
  Check: () => null,
  CheckCircle2: () => null,
  GraduationCap: () => null,
  Mic: () => null,
  MoveLeft: () => null,
  Settings: () => null,
  ShieldCheck: () => null,
  Volume2: () => null,
  VolumeX: () => null,
  WifiOff: () => null,
}));

const mockReplace = jest.fn();
const mockGetOnboardingPreferences = jest.fn();
const mockSaveOnboardingPreferences = jest.fn();
const mockGetRecordingPermissionsAsync = jest.fn();
const mockRequestRecordingPermissionsAsync = jest.fn();
const mockSyncSentryActivation = jest.fn();
const mockResolveDevExperienceConfig = jest.fn();

jest.mock("../../../src/dev/devConfigResolver", () => ({
  resolveDevExperienceConfig: (...args: unknown[]) => mockResolveDevExperienceConfig(...args),
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({
    replace: mockReplace,
    push: jest.fn(),
    back: jest.fn(),
    canGoBack: () => false,
  }),
}));

jest.mock("expo-audio", () => ({
  getRecordingPermissionsAsync: (...args: unknown[]) => mockGetRecordingPermissionsAsync(...args),
  requestRecordingPermissionsAsync: (...args: unknown[]) =>
    mockRequestRecordingPermissionsAsync(...args),
}));

jest.mock("../../../src/core/db/repositories", () => ({
  studyContentRepository: {
    getOnboardingPreferences: (...args: unknown[]) => mockGetOnboardingPreferences(...args),
    saveOnboardingPreferences: (...args: unknown[]) => mockSaveOnboardingPreferences(...args),
  },
}));

jest.mock("../../../src/features/feedback/engine/sentrySetup", () => ({
  syncSentryActivation: (...args: unknown[]) => mockSyncSentryActivation(...args),
}));

describe("OnboardingScreen", () => {
  beforeEach(() => {
    mockReplace.mockReset();
    mockGetOnboardingPreferences.mockReset();
    mockSaveOnboardingPreferences.mockReset();
    mockGetRecordingPermissionsAsync.mockReset();
    mockRequestRecordingPermissionsAsync.mockReset();
    mockSyncSentryActivation.mockReset();
    mockResolveDevExperienceConfig.mockReset();
    mockResolveDevExperienceConfig.mockReturnValue({
      enabled: false,
      onboardingMicMode: "system",
    });
    mockGetOnboardingPreferences.mockReturnValue({
      completed: false,
      learnerProfile: "beginner",
      scriptAutoPlayAudio: false,
      scriptSpeakingEnabled: true,
      scriptSpeakingMode: "all",
      legalAcceptedAt: null,
      legalVersion: null,
    });
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
    mockRequestRecordingPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
  });

  test("requires explicit legal consent on step 1, opens legal URLs without toggling consent, and hides skip", async () => {
    const openUrlSpy = jest.spyOn(Linking, "openURL").mockResolvedValue(true as never);
    const { getByLabelText, getByText, queryByText } = await render(<OnboardingScreen />);

    expect(getByText("Leer stap voor stap Surayt lezen")).toBeTruthy();
    expect(getByText("Šlomo (Hallo)")).toBeTruthy();
    expect(queryByText("Overslaan")).toBeNull();

    // Pressing continue before checking the box does not advance or persist consent
    await fireEvent.press(getByText("Akkoord en doorgaan"));
    expect(mockSaveOnboardingPreferences).not.toHaveBeenCalled();

    // Tapping legal links opens the published GitHub Pages URLs without toggling checkbox
    await fireEvent.press(getByText("Privacyverklaring"));
    await fireEvent.press(getByText("Gebruikersvoorwaarden"));
    expect(openUrlSpy).toHaveBeenCalledWith(LEGAL_URLS.privacyPolicy);
    expect(openUrlSpy).toHaveBeenCalledWith(LEGAL_URLS.termsOfUse);
    expect(
      getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden").props
        .accessibilityState
    ).toEqual({ checked: false });

    openUrlSpy.mockRestore();
  });

  test("shows only legal consent step for existing users and returns to dashboard without overwriting preferences", async () => {
    mockGetOnboardingPreferences.mockReturnValue({
      completed: true,
      learnerProfile: "heritage",
      scriptAutoPlayAudio: true,
      scriptSpeakingEnabled: false,
      scriptSpeakingMode: "silent",
      legalAcceptedAt: null,
      legalVersion: null,
    });

    const { getByLabelText, getByText } = await render(<OnboardingScreen />);

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));

    expect(mockSaveOnboardingPreferences).toHaveBeenCalledTimes(1);
    expect(mockSaveOnboardingPreferences).toHaveBeenCalledWith(
      expect.objectContaining({
        legalVersion: LEGAL_VERSION,
        legalAcceptedAt: expect.any(String),
      })
    );
    expect(mockSyncSentryActivation).toHaveBeenCalledWith(true, DEFAULT_CRASH_REPORTING_ENABLED);
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
    expect(mockRequestRecordingPermissionsAsync).not.toHaveBeenCalled();
  });

  test("requests microphone only on user tap and routes beginners to lesson 1", async () => {
    const { getByLabelText, getByText } = await render(<OnboardingScreen />);

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));

    expect(mockSaveOnboardingPreferences).toHaveBeenCalledWith(
      expect.objectContaining({
        legalVersion: LEGAL_VERSION,
        legalAcceptedAt: expect.any(String),
      })
    );

    // Step 2: pre-permission primer must not auto-trigger OS dialog
    expect(getByText("Oefen je uitspraak met de microfoon")).toBeTruthy();
    expect(mockRequestRecordingPermissionsAsync).not.toHaveBeenCalled();

    await fireEvent.press(getByText("Microfoon inschakelen"));
    await waitFor(() => {
      expect(mockRequestRecordingPermissionsAsync).toHaveBeenCalledTimes(1);
      expect(getByText("Hoe bekend ben je met Surayt?")).toBeTruthy();
    });

    await fireEvent.press(getByText("Start mijn eerste les"));

    expect(mockSaveOnboardingPreferences).toHaveBeenLastCalledWith({
      completed: true,
      learnerProfile: "beginner",
      scriptAutoPlayAudio: false,
      scriptSpeakingEnabled: true,
    });
    expect(mockReplace).toHaveBeenCalledWith("/alphabet/lesson/script_01_letters_a?skipBriefing=1");
  });

  test("allows continuing without microphone when denied and routes readers to placement", async () => {
    mockRequestRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });
    const { getByLabelText, getByText } = await render(<OnboardingScreen />);

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));

    await fireEvent.press(getByText("Microfoon inschakelen"));
    await waitFor(() => {
      expect(getByText("Doorgaan zonder microfoon")).toBeTruthy();
    });

    await fireEvent.press(getByText("Doorgaan zonder microfoon"));
    expect(getByText("Hoe bekend ben je met Surayt?")).toBeTruthy();

    await fireEvent.press(getByText("Ik kan Serto al lezen"));
    await fireEvent.press(getByText("Start leestest"));

    expect(mockSaveOnboardingPreferences).toHaveBeenLastCalledWith({
      completed: true,
      learnerProfile: "reader",
      scriptAutoPlayAudio: false,
      scriptSpeakingEnabled: true,
    });
    expect(mockReplace).toHaveBeenCalledWith("/alphabet/exam?mode=placement");
  });

  test("allows skipping microphone primer via secondary CTA without OS prompt", async () => {
    const { getByLabelText, getByText } = await render(<OnboardingScreen />);

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));

    await fireEvent.press(getByText("Niet nu, stil oefenen"));
    expect(mockRequestRecordingPermissionsAsync).not.toHaveBeenCalled();
    expect(getByText("Hoe bekend ben je met Surayt?")).toBeTruthy();
  });

  test("shows open settings button when microphone is permanently denied and opens settings", async () => {
    const openSettingsSpy = jest.spyOn(Linking, "openSettings").mockResolvedValue();
    mockRequestRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });
    const { getByLabelText, getByText } = await render(<OnboardingScreen />);

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));

    await fireEvent.press(getByText("Microfoon inschakelen"));
    await waitFor(() => {
      expect(getByText("Open instellingen")).toBeTruthy();
    });

    await fireEvent.press(getByText("Open instellingen"));
    expect(openSettingsSpy).toHaveBeenCalledTimes(1);

    openSettingsSpy.mockRestore();
  });

  test("hides open settings button when microphone is denied but canAskAgain is true", async () => {
    mockRequestRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
    const { getByLabelText, getByText, queryByText } = await render(<OnboardingScreen />);

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));

    await fireEvent.press(getByText("Microfoon inschakelen"));
    await waitFor(() => {
      expect(getByText("Doorgaan zonder microfoon")).toBeTruthy();
    });

    expect(queryByText("Open instellingen")).toBeNull();
  });

  test("requests microphone permission in dev force_idle mode when user taps enable", async () => {
    mockResolveDevExperienceConfig.mockReturnValue({
      enabled: true,
      onboardingMicMode: "force_idle",
    });
    const { getByLabelText, getByText } = await render(<OnboardingScreen />);

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));

    expect(getByText("Microfoon inschakelen")).toBeTruthy();
    await fireEvent.press(getByText("Microfoon inschakelen"));

    await waitFor(() => {
      expect(mockRequestRecordingPermissionsAsync).toHaveBeenCalledTimes(1);
      expect(getByText("Hoe bekend ben je met Surayt?")).toBeTruthy();
    });
  });
});
