import { Linking } from "react-native";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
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
  ShieldCheck: () => null,
  Volume2: () => null,
  VolumeX: () => null,
  WifiOff: () => null,
}));

const mockReplace = jest.fn();
const mockSaveOnboardingPreferences = jest.fn();
const mockGetRecordingPermissionsAsync = jest.fn();
const mockRequestRecordingPermissionsAsync = jest.fn();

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
    saveOnboardingPreferences: (...args: unknown[]) => mockSaveOnboardingPreferences(...args),
  },
}));

describe("OnboardingScreen", () => {
  beforeEach(() => {
    mockReplace.mockReset();
    mockSaveOnboardingPreferences.mockReset();
    mockGetRecordingPermissionsAsync.mockReset();
    mockRequestRecordingPermissionsAsync.mockReset();
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
    mockRequestRecordingPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
  });

  test("requires explicit legal consent on step 1, opens legal URLs, and hides skip", async () => {
    const openUrlSpy = jest.spyOn(Linking, "openURL").mockResolvedValue(true as never);
    const { getByText, queryByText } = await render(<OnboardingScreen />);

    expect(getByText("Leer stap voor stap Surayt lezen")).toBeTruthy();
    expect(getByText("Lees van rechts naar links")).toBeTruthy();
    expect(queryByText("Overslaan")).toBeNull();

    // Pressing continue before checking the box does not advance or persist consent
    await fireEvent.press(getByText("Akkoord en doorgaan"));
    expect(mockSaveOnboardingPreferences).not.toHaveBeenCalled();

    // Tapping legal links opens the published GitHub Pages URLs
    await fireEvent.press(getByText("privacyverklaring"));
    await fireEvent.press(getByText("gebruikersvoorwaarden"));
    expect(openUrlSpy).toHaveBeenCalledWith(LEGAL_URLS.privacyPolicy);
    expect(openUrlSpy).toHaveBeenCalledWith(LEGAL_URLS.termsOfUse);

    openUrlSpy.mockRestore();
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
});
