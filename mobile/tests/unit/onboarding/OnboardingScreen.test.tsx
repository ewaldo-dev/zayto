import { Dimensions, Linking, Platform, StyleSheet } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { fireEvent, render, waitFor, within } from "@testing-library/react-native";
import { LEGAL_URLS, LEGAL_VERSION } from "../../../src/core/config/legalUrls";
import {
  applyUserPreferencesPatch,
  type UserPreferences,
} from "../../../src/core/preferences/userPreferencesModel";
import { useAppStore } from "../../../src/store/useAppStore";
import OnboardingScreen from "../../../src/features/onboarding/OnboardingScreen";

jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("lucide-react-native", () => ({
  AlertCircle: () => null,
  ArrowLeft: () => null,
  ArrowRight: () => null,
  Check: () => null,
  ChevronDown: () => null,
  ChevronRight: () => null,
  ClipboardCheck: () => null,
  CheckCircle2: () => null,
  HardDrive: () => null,
  FileUp: () => null,
  History: () => null,
  Info: () => null,
  Leaf: () => null,
  Mic: () => null,
  MoveLeft: () => null,
  Settings: () => null,
  ShieldCheck: () => null,
  Volume2: () => null,
  VolumeX: () => null,
  WifiOff: () => null,
  X: () => null,
}));

const mockReplace = jest.fn();
const mockGetOnboardingPreferences = jest.fn();
const mockSaveOnboardingPreferences = jest.fn();
const mockUpdateUserPreferences = jest.fn();
const mockCompleteOnboardingWithPreferences = jest.fn();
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
  progressBackupRepository: { getRestoreIssue: () => null },
  studyContentRepository: {
    getOnboardingPreferences: (...args: unknown[]) => mockGetOnboardingPreferences(...args),
    saveOnboardingPreferences: (...args: unknown[]) => mockSaveOnboardingPreferences(...args),
  },
}));

jest.mock("../../../src/core/preferences/userPreferencesActions", () => ({
  updateUserPreferences: (...args: unknown[]) => mockUpdateUserPreferences(...args),
  completeOnboardingWithPreferences: (...args: unknown[]) =>
    mockCompleteOnboardingWithPreferences(...args),
}));

jest.mock("../../../src/features/feedback/engine/sentrySetup", () => ({
  syncSentryActivation: (...args: unknown[]) => mockSyncSentryActivation(...args),
}));

jest.mock("../../../src/core/backup/progressBackupTransfer", () => ({}));
jest.mock("../../../src/features/backup/engine/hydrateStoreFlags", () => ({}));

describe("OnboardingScreen", () => {
  beforeEach(() => {
    useAppStore.setState({
      scriptMode: "dual",
      reviewSilentMode: false,
      scriptAutoPlayAudio: false,
      scriptSpeakingMode: "all",
      dictionarySortMode: "curriculum",
      dictionaryFilter: "all",
      dailyGoal: "calm",
      examLevel: "normal",
      onboardingDraft: null,
    });
    mockReplace.mockReset();
    mockGetOnboardingPreferences.mockReset();
    mockSaveOnboardingPreferences.mockReset();
    mockUpdateUserPreferences.mockReset();
    mockCompleteOnboardingWithPreferences.mockReset();
    mockGetRecordingPermissionsAsync.mockReset();
    mockRequestRecordingPermissionsAsync.mockReset();
    mockSyncSentryActivation.mockReset();
    mockResolveDevExperienceConfig.mockReset();
    mockUpdateUserPreferences.mockImplementation((patch: Partial<UserPreferences>) => {
      const next = applyUserPreferencesPatch(useAppStore.getState(), patch);
      useAppStore.getState().applyUserPreferences(next);
      return true;
    });
    mockCompleteOnboardingWithPreferences.mockImplementation(
      (input: {
        learnerProfile: string;
        scriptSpeakingMode: UserPreferences["scriptSpeakingMode"];
        dailyGoal: UserPreferences["dailyGoal"];
        examLevel?: UserPreferences["examLevel"];
      }) => {
        const next = applyUserPreferencesPatch(useAppStore.getState(), {
          scriptAutoPlayAudio: true,
          scriptSpeakingMode: input.scriptSpeakingMode,
          dailyGoal: input.dailyGoal,
          examLevel: input.examLevel,
        });
        useAppStore.getState().applyUserPreferences(next);
        return true;
      }
    );
    mockResolveDevExperienceConfig.mockReturnValue({
      enabled: false,
      onboardingMicMode: "system",
    });
    mockGetOnboardingPreferences.mockReturnValue({
      completed: false,
      learnerProfile: "beginner",
      legalAcceptedAt: null,
      legalVersion: null,
    });
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
    mockRequestRecordingPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
  });

  test("requires explicit legal consent on step 1, opens legal URLs without toggling consent, and hides skip", async () => {
    (WebBrowser.openBrowserAsync as jest.Mock).mockClear();
    const { getByLabelText, getByRole, getByText, queryByText } = await render(
      <OnboardingScreen />
    );

    expect(getByText("Leer stap voor stap Surayt lezen")).toBeTruthy();
    expect(getByText("Šlomo (Hallo)")).toBeTruthy();
    expect(queryByText("Overslaan")).toBeNull();
    expect(queryByText("Stap 1 van 5")).toBeNull();

    const progressBar = getByRole("progressbar", { name: "Stap 1 van 5" });
    expect(progressBar.props.accessibilityValue).toEqual({ min: 1, max: 5, now: 1 });

    const privacyLinkBtn = getByRole("link", { name: "Privacyverklaring" });
    const termsLinkBtn = getByRole("link", { name: "Gebruikersvoorwaarden" });
    expect(StyleSheet.flatten(privacyLinkBtn.props.style).minHeight).toBeGreaterThanOrEqual(44);
    expect(StyleSheet.flatten(termsLinkBtn.props.style).minHeight).toBeGreaterThanOrEqual(44);

    // Pressing continue before checking the box does not advance or persist consent
    await fireEvent.press(getByText("Akkoord en doorgaan"));
    expect(mockSaveOnboardingPreferences).not.toHaveBeenCalled();
    expect(mockCompleteOnboardingWithPreferences).not.toHaveBeenCalled();
    expect(mockUpdateUserPreferences).not.toHaveBeenCalled();

    // Tapping legal links opens the published GitHub Pages URLs without toggling checkbox
    await fireEvent.press(privacyLinkBtn);
    await fireEvent.press(termsLinkBtn);
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      LEGAL_URLS.privacyPolicy,
      expect.any(Object)
    );
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      LEGAL_URLS.termsOfUse,
      expect.any(Object)
    );
    expect(
      getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden").props
        .accessibilityState
    ).toEqual({ checked: false });
  });

  test("credits the course source on step 1 only", async () => {
    const { getByLabelText, getByText, queryByTestId } = await render(<OnboardingScreen />);

    expect(
      getByText(
        "Met dank aan Šlomo Surayt en Prof. Dr. Shabo Talay. Een belangrijk deel van het lesmateriaal en de audio komt uit hun cursus."
      )
    ).toBeTruthy();

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));
    expect(queryByTestId("onboarding-source-credit")).toBeNull();
  });

  test("shows only legal consent step for existing users and returns to dashboard without overwriting preferences", async () => {
    mockGetOnboardingPreferences.mockReturnValue({
      completed: true,
      learnerProfile: "heritage",
      legalAcceptedAt: null,
      legalVersion: null,
    });

    const { getByLabelText, getByText } = await render(<OnboardingScreen />);

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));

    expect(mockSaveOnboardingPreferences).toHaveBeenCalledTimes(1);
    expect(mockSaveOnboardingPreferences).toHaveBeenCalledWith({
      legalAcceptedAt: expect.any(String),
      legalVersion: LEGAL_VERSION,
    });
    expect(mockCompleteOnboardingWithPreferences).not.toHaveBeenCalled();
    expect(mockUpdateUserPreferences).not.toHaveBeenCalled();
    expect(mockSyncSentryActivation).toHaveBeenCalledWith(true, false);
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
    expect(mockRequestRecordingPermissionsAsync).not.toHaveBeenCalled();
  });

  test("requests microphone only on user tap, completes 5-step flow with defaults ON, and routes beginners to lesson 1", async () => {
    const { getByLabelText, getByRole, getByText, queryByTestId, queryByText } = await render(
      <OnboardingScreen />
    );

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));

    expect(mockSaveOnboardingPreferences).toHaveBeenCalledWith(
      expect.objectContaining({
        legalVersion: LEGAL_VERSION,
        legalAcceptedAt: expect.any(String),
      })
    );

    // Step 2: pre-permission primer must not auto-trigger OS dialog; skip is hidden in header
    expect(getByText("Oefen je uitspraak met de microfoon")).toBeTruthy();
    expect(getByText("Oefen zonder microfoon")).toBeTruthy();
    expect(queryByText("Overslaan")).toBeNull();
    expect(queryByText("Stap 2 van 5")).toBeNull();
    expect(getByRole("progressbar", { name: "Stap 2 van 5" }).props.accessibilityValue).toEqual({
      min: 1,
      max: 5,
      now: 2,
    });
    expect(mockRequestRecordingPermissionsAsync).not.toHaveBeenCalled();

    await fireEvent.press(getByText("Microfoon inschakelen"));
    await waitFor(() => {
      expect(mockRequestRecordingPermissionsAsync).toHaveBeenCalledTimes(1);
      expect(getByText("Hoe bekend ben je met Surayt?")).toBeTruthy();
    });

    // Step 3: only starting-point options, no audio or backup toggles
    expect(queryByTestId("onboarding-audio-toggle")).toBeNull();
    expect(queryByTestId("onboarding-backup-toggle")).toBeNull();
    expect(getByText("Overslaan")).toBeTruthy();
    expect(queryByText("Stap 3 van 5")).toBeNull();
    expect(getByRole("progressbar", { name: "Stap 3 van 5" }).props.accessibilityValue).toEqual({
      min: 1,
      max: 5,
      now: 3,
    });

    await fireEvent.press(getByText("Volgende"));

    // Step 4: the daily goal and nothing else
    expect(getByText("Kies je dagdoel")).toBeTruthy();
    expect(queryByText("Uitspraak automatisch")).toBeNull();
    expect(queryByText("Toetsnorm")).toBeNull();
    expect(queryByText("Overslaan")).toBeNull();
    expect(getByRole("progressbar", { name: "Stap 4 van 5" }).props.accessibilityValue).toEqual({
      min: 1,
      max: 5,
      now: 4,
    });
    await fireEvent.press(getByText("Volgende"));

    // Step 5: what comes next, without a choice
    expect(getByText("Klaar voor je eerste les")).toBeTruthy();
    expect(queryByText("Kies je toetsnorm")).toBeNull();
    expect(getByRole("progressbar", { name: "Stap 5 van 5" })).toBeTruthy();

    await fireEvent.press(getByText("Start mijn eerste les"));

    expect(mockCompleteOnboardingWithPreferences).toHaveBeenLastCalledWith({
      learnerProfile: "beginner",
      scriptSpeakingMode: "all",
      dailyGoal: "calm",
    });
    expect(mockSaveOnboardingPreferences).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().scriptSpeakingMode).toBe("all");
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/alphabet/lesson/[id]",
      params: { id: "script_01_letters_a", skipBriefing: "1" },
    });
  });

  test("allows continuing without microphone when denied, persists silent speaking mode, and routes readers to Fasetoets 1", async () => {
    mockRequestRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });
    const { getByLabelText, getByText } = await render(<OnboardingScreen />);

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));

    await fireEvent.press(getByText("Microfoon inschakelen"));
    await waitFor(() => {
      expect(getByText("Doorgaan zonder microfoon")).toBeTruthy();
    });
    expect(
      getByText(
        "Geen probleem. Je begint zonder meespreken. Later aanzetten kan bij Instellingen, onder Meespreken."
      )
    ).toBeTruthy();

    await fireEvent.press(getByText("Doorgaan zonder microfoon"));
    expect(getByText("Hoe bekend ben je met Surayt?")).toBeTruthy();

    await fireEvent.press(getByText("Ik kan Serto al lezen"));
    await fireEvent.press(getByText("Volgende"));
    await fireEvent.press(getByText("Volgende"));
    expect(getByText("Kies je toetsnorm")).toBeTruthy();
    expect(getByText("18 van de 24 goed")).toBeTruthy();
    await fireEvent.press(getByText("Naar Fasetoets 1"));

    expect(mockCompleteOnboardingWithPreferences).toHaveBeenLastCalledWith({
      learnerProfile: "reader",
      scriptSpeakingMode: "silent",
      dailyGoal: "calm",
      examLevel: "normal",
    });
    expect(mockSaveOnboardingPreferences).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().scriptSpeakingMode).toBe("silent");
    expect(mockReplace).toHaveBeenCalledWith("/alphabet/exam");
  });

  test("tracks silent speaking mode on Step 2 opt-out and commits it atomically at Step 4", async () => {
    const { getByLabelText, getByText } = await render(<OnboardingScreen />);

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));

    await fireEvent.press(getByText("Oefen zonder microfoon"));
    expect(mockRequestRecordingPermissionsAsync).not.toHaveBeenCalled();
    expect(mockUpdateUserPreferences).not.toHaveBeenCalled();
    expect(mockSaveOnboardingPreferences).toHaveBeenCalledTimes(1);
    expect(mockSaveOnboardingPreferences).toHaveBeenCalledWith({
      legalAcceptedAt: expect.any(String),
      legalVersion: LEGAL_VERSION,
    });
    expect(getByText("Hoe bekend ben je met Surayt?")).toBeTruthy();

    await fireEvent.press(getByText("Volgende"));
    await fireEvent.press(getByText("Volgende"));
    await fireEvent.press(getByText("Start mijn eerste les"));
    expect(mockCompleteOnboardingWithPreferences).toHaveBeenLastCalledWith({
      learnerProfile: "beginner",
      scriptSpeakingMode: "silent",
      dailyGoal: "calm",
    });
    expect(useAppStore.getState().scriptSpeakingMode).toBe("silent");
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/alphabet/lesson/[id]",
      params: { id: "script_01_letters_a", skipBriefing: "1" },
    });
  });

  test("restores speaking mode to all if user goes back from Step 3 and grants microphone", async () => {
    const { getByLabelText, getByText } = await render(<OnboardingScreen />);

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));

    await fireEvent.press(getByText("Oefen zonder microfoon"));
    expect(getByText("Hoe bekend ben je met Surayt?")).toBeTruthy();

    await fireEvent.press(getByLabelText("Vorige stap"));
    await fireEvent.press(getByText("Microfoon inschakelen"));
    await waitFor(() => {
      expect(getByText("Hoe bekend ben je met Surayt?")).toBeTruthy();
    });

    await fireEvent.press(getByText("Volgende"));
    await fireEvent.press(getByText("Volgende"));
    await fireEvent.press(getByText("Start mijn eerste les"));
    expect(mockCompleteOnboardingWithPreferences).toHaveBeenLastCalledWith({
      learnerProfile: "beginner",
      scriptSpeakingMode: "all",
      dailyGoal: "calm",
    });
    expect(useAppStore.getState().scriptSpeakingMode).toBe("all");
  });

  test("keeps the profile when navigating back to Step 3", async () => {
    const { getByLabelText, getByRole, getByText } = await render(<OnboardingScreen />);
    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));
    await fireEvent.press(getByText("Oefen zonder microfoon"));
    await fireEvent.press(getByText("Ik spreek of versta al Surayt"));
    await fireEvent.press(getByText("Volgende"));
    await fireEvent.press(getByLabelText("Vorige stap"));
    expect(
      getByRole("radio", { name: /Ik spreek of versta/ }).props.accessibilityState.checked
    ).toBe(true);
  });

  test("persists explicit defaults and leaves backup notice unseen when skipping onboarding on Step 3", async () => {
    const { getByLabelText, getByText, queryByText } = await render(<OnboardingScreen />);

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));

    // Top-right skip is hidden on Step 2; learner uses the single bottom opt-out to reach Step 3
    expect(queryByText("Overslaan")).toBeNull();
    await fireEvent.press(getByText("Oefen zonder microfoon"));

    await fireEvent.press(getByText("Overslaan"));
    expect(mockCompleteOnboardingWithPreferences).toHaveBeenLastCalledWith({
      learnerProfile: "beginner",
      scriptSpeakingMode: "silent",
      dailyGoal: "calm",
    });
    expect(mockSaveOnboardingPreferences).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenCalledWith("/(tabs)");
  });

  test("stays on ready step, shows an error, and retries when onboarding completion fails", async () => {
    mockCompleteOnboardingWithPreferences.mockReturnValueOnce(false);
    const { getByLabelText, getByRole, getByText } = await render(<OnboardingScreen />);

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));
    await fireEvent.press(getByText("Oefen zonder microfoon"));
    expect(getByText("Hoe bekend ben je met Surayt?")).toBeTruthy();

    await fireEvent.press(getByText("Volgende"));
    await fireEvent.press(getByText("Volgende"));
    await fireEvent.press(getByText("Start mijn eerste les"));

    expect(mockCompleteOnboardingWithPreferences).toHaveBeenCalledWith({
      learnerProfile: "beginner",
      scriptSpeakingMode: "silent",
      dailyGoal: "calm",
    });
    expect(mockReplace).not.toHaveBeenCalled();
    expect(getByText("Klaar voor je eerste les")).toBeTruthy();
    expect(
      getByRole("alert", {
        name: "Je leergang kon niet worden opgeslagen. Je voortgang is niet gewijzigd. Probeer het opnieuw.",
      })
    ).toBeTruthy();

    await fireEvent.press(getByText("Start mijn eerste les"));
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/alphabet/lesson/[id]",
      params: { id: "script_01_letters_a", skipBriefing: "1" },
    });
  });

  test("shows an error and retries legal consent persistence without advancing", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockSaveOnboardingPreferences.mockImplementationOnce(() => {
      throw new Error("disk full");
    });
    const { getByLabelText, getByRole, getByText } = await render(<OnboardingScreen />);

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));

    expect(
      getByRole("alert", {
        name: "Je akkoord kon niet worden opgeslagen. Probeer het opnieuw.",
      })
    ).toBeTruthy();
    expect(getByText("Akkoord en doorgaan")).toBeTruthy();

    await fireEvent.press(getByText("Akkoord en doorgaan"));
    expect(getByText("Microfoon inschakelen")).toBeTruthy();
    warnSpy.mockRestore();
  });

  test("mic opt-out keeps silent practice and autoplay untouched until completion", async () => {
    useAppStore.setState({ reviewSilentMode: false, scriptAutoPlayAudio: true });
    const { getByLabelText, getByText } = await render(<OnboardingScreen />);

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));
    await fireEvent.press(getByText("Oefen zonder microfoon"));

    expect(mockUpdateUserPreferences).not.toHaveBeenCalled();
    expect(useAppStore.getState().reviewSilentMode).toBe(false);
    expect(useAppStore.getState().scriptAutoPlayAudio).toBe(true);
    expect(getByText("Hoe bekend ben je met Surayt?")).toBeTruthy();
  });

  test("turns speaking on for the heritage profile after granting microphone", async () => {
    const { getByLabelText, getByText } = await render(<OnboardingScreen />);

    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));

    await fireEvent.press(getByText("Microfoon inschakelen"));
    await waitFor(() => {
      expect(getByText("Hoe bekend ben je met Surayt?")).toBeTruthy();
    });

    await fireEvent.press(getByText("Ik spreek of versta al Surayt"));
    await fireEvent.press(getByText("Volgende"));
    await fireEvent.press(getByText("Volgende"));
    await fireEvent.press(getByText("Start mijn eerste les"));

    expect(mockCompleteOnboardingWithPreferences).toHaveBeenLastCalledWith({
      learnerProfile: "heritage",
      scriptSpeakingMode: "all",
      dailyGoal: "calm",
    });
    expect(mockSaveOnboardingPreferences).toHaveBeenCalledTimes(1);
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

  test("applies compact height layout and hairline dock divider on 320x533 viewport without trust card", async () => {
    const dimsSpy = jest.spyOn(Dimensions, "get").mockReturnValue({
      width: 320,
      height: 533,
      scale: 1.5,
      fontScale: 1,
    });

    const { getByTestId, queryByTestId } = await render(<OnboardingScreen />);
    const topRowStyle = StyleSheet.flatten(getByTestId("flow-progress-header").props.style);
    const bottomDockStyle = StyleSheet.flatten(getByTestId("onboarding-bottom-dock").props.style);

    expect(topRowStyle.paddingTop).toBe(8);
    expect(topRowStyle.paddingBottom).toBe(4);
    for (const slot of [0, 2]) {
      const side = getByTestId("flow-progress-header").children[slot] as unknown as {
        props: { style: object };
      };
      expect(StyleSheet.flatten(side.props.style)).toMatchObject({ minHeight: 44 });
    }
    expect(queryByTestId("onboarding-trust-card")).toBeNull();
    expect(bottomDockStyle.borderTopWidth).toBe(StyleSheet.hairlineWidth);
    expect(StyleSheet.flatten(getByTestId("onboarding-source-credit").props.style).marginTop).toBe(
      12
    );
    expect(
      within(getByTestId("onboarding-bottom-dock")).getByText("Akkoord en doorgaan")
    ).toBeTruthy();
    dimsSpy.mockRestore();
  });

  test("keeps normal spacing on 390x844 viewport without trust card", async () => {
    const dimsSpy = jest.spyOn(Dimensions, "get").mockReturnValue({
      width: 390,
      height: 844,
      scale: 3,
      fontScale: 1,
    });

    const { getByTestId, queryByTestId } = await render(<OnboardingScreen />);
    const topRowStyle = StyleSheet.flatten(getByTestId("flow-progress-header").props.style);

    expect(topRowStyle.paddingTop).toBe(14);
    expect(topRowStyle.paddingBottom).toBe(8);
    for (const slot of [0, 2]) {
      const side = getByTestId("flow-progress-header").children[slot] as unknown as {
        props: { style: object };
      };
      expect(StyleSheet.flatten(side.props.style)).toMatchObject({ minHeight: 44 });
    }
    expect(queryByTestId("onboarding-trust-card")).toBeNull();
    dimsSpy.mockRestore();
  });

  test("applies compact height spacing on the later steps at 320x533 viewport", async () => {
    const dimsSpy = jest.spyOn(Dimensions, "get").mockReturnValue({
      width: 320,
      height: 533,
      scale: 1.5,
      fontScale: 1,
    });

    const { getByLabelText, getByTestId, getByText } = await render(<OnboardingScreen />);
    await fireEvent.press(getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden"));
    await fireEvent.press(getByText("Akkoord en doorgaan"));

    const privacyStyle = StyleSheet.flatten(getByTestId("onboarding-mic-privacy-box").props.style);
    expect(privacyStyle.marginTop).toBe(12);
    expect(privacyStyle.padding).toBeUndefined();

    await fireEvent.press(getByText("Oefen zonder microfoon"));
    expect(getByTestId("onboarding-profile-step")).toBeTruthy();

    await fireEvent.press(getByText("Volgende"));
    expect(StyleSheet.flatten(getByText("Kies je dagdoel").props.style).fontSize).toBe(20);
    await fireEvent.press(getByText("Volgende"));
    expect(StyleSheet.flatten(getByText("Klaar voor je eerste les").props.style).fontSize).toBe(20);
    dimsSpy.mockRestore();
  });

  describe("daily goal and exam level", () => {
    async function openGoalStep() {
      const view = await render(<OnboardingScreen />);
      await fireEvent.press(
        view.getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden")
      );
      await fireEvent.press(view.getByText("Akkoord en doorgaan"));
      await fireEvent.press(view.getByText("Oefen zonder microfoon"));
      await fireEvent.press(view.getByText("Volgende"));
      return view;
    }

    test("keeps the chosen goal after going back and stores it at the end", async () => {
      const view = await openGoalStep();
      expect(view.getByRole("radio", { name: /Rustig/ }).props.accessibilityState.checked).toBe(
        true
      );

      await fireEvent.press(view.getByText("Intensief"));
      expect(mockCompleteOnboardingWithPreferences).not.toHaveBeenCalled();
      await fireEvent.press(view.getByLabelText("Vorige stap"));
      await fireEvent.press(view.getByText("Volgende"));
      expect(view.getByRole("radio", { name: /Intensief/ }).props.accessibilityState.checked).toBe(
        true
      );

      await fireEvent.press(view.getByText("Volgende"));
      await fireEvent.press(view.getByText("Start mijn eerste les"));
      expect(mockCompleteOnboardingWithPreferences).toHaveBeenLastCalledWith(
        expect.objectContaining({ dailyGoal: "intensive" })
      );
      expect(useAppStore.getState().dailyGoalXp).toBe(100);
    });

    test("goes on at the same step with the same choices after Android rebuilds the screen", async () => {
      const first = await openGoalStep();
      await fireEvent.press(first.getByText("Intensief"));
      await first.unmount();
      mockGetOnboardingPreferences.mockReturnValue({
        completed: false,
        learnerProfile: "beginner",
        legalAcceptedAt: "2026-12-31T09:00:00.000Z",
        legalVersion: LEGAL_VERSION,
      });

      const second = await render(<OnboardingScreen />);
      expect(
        second.getByRole("radio", { name: /Intensief/ }).props.accessibilityState.checked
      ).toBe(true);
      await fireEvent.press(second.getByText("Volgende"));
      await fireEvent.press(second.getByText("Start mijn eerste les"));
      expect(useAppStore.getState().onboardingDraft).toBeNull();
    });

    async function openReaderExamLevel() {
      const view = await openGoalStep();
      await fireEvent.press(view.getByLabelText("Vorige stap"));
      await fireEvent.press(view.getByText("Ik kan Serto al lezen"));
      await fireEvent.press(view.getByText("Volgende"));
      await fireEvent.press(view.getByText("Volgende"));
      return view;
    }
    const lastSaved = () => mockCompleteOnboardingWithPreferences.mock.lastCall?.[0];

    test("keeps a reader's exam level after Android rebuilds the screen and stores it", async () => {
      const first = await openReaderExamLevel();
      await fireEvent.press(first.getByText("Streng (90%)"));
      expect(mockUpdateUserPreferences).not.toHaveBeenCalled();
      await first.unmount();
      mockGetOnboardingPreferences.mockReturnValue({
        completed: false,
        learnerProfile: "beginner",
        legalAcceptedAt: "2026-12-31T09:00:00.000Z",
        legalVersion: LEGAL_VERSION,
      });

      const second = await render(<OnboardingScreen />);
      expect(second.getByRole("radio", { name: /Streng/ }).props.accessibilityState.checked).toBe(
        true
      );
      await fireEvent.press(second.getByText("Naar Fasetoets 1"));
      expect(lastSaved()).toMatchObject({ learnerProfile: "reader", examLevel: "strict" });
    });

    test("another starting point stores no level that is out of sight", async () => {
      const view = await openReaderExamLevel();
      await fireEvent.press(view.getByText("Streng (90%)"));
      await fireEvent.press(view.getByLabelText("Vorige stap"));
      await fireEvent.press(view.getByLabelText("Vorige stap"));
      await fireEvent.press(view.getByText("Ik ben helemaal nieuw"));
      await fireEvent.press(view.getByText("Volgende"));
      await fireEvent.press(view.getByText("Volgende"));
      await fireEvent.press(view.getByText("Start mijn eerste les"));
      expect(lastSaved().examLevel).toBeUndefined();
      expect(useAppStore.getState().examLevel).toBe("normal");
    });

    test("skipping stores no level, also for a reader", async () => {
      const view = await openReaderExamLevel();
      await fireEvent.press(view.getByText("Streng (90%)"));
      await fireEvent.press(view.getByLabelText("Vorige stap"));
      await fireEvent.press(view.getByLabelText("Vorige stap"));
      await fireEvent.press(view.getByText("Overslaan"));
      expect(lastSaved()).toMatchObject({ learnerProfile: "reader" });
      expect(lastSaved().examLevel).toBeUndefined();
    });

    test("web has the same steps without the microphone", async () => {
      const originalOs = Platform.OS;
      Object.defineProperty(Platform, "OS", { configurable: true, value: "web" });
      const view = await render(<OnboardingScreen />);
      await fireEvent.press(
        view.getByLabelText("Akkoord met privacyverklaring en gebruikersvoorwaarden")
      );
      await fireEvent.press(view.getByText("Akkoord en doorgaan"));
      expect(view.getByRole("progressbar", { name: "Stap 2 van 4" })).toBeTruthy();
      await fireEvent.press(view.getByText("Volgende"));
      expect(view.getByText("Kies je dagdoel")).toBeTruthy();
      await fireEvent.press(view.getByText("Volgende"));
      expect(view.getByText("Klaar voor je eerste les")).toBeTruthy();
      await view.unmount();
      Object.defineProperty(Platform, "OS", { configurable: true, value: originalOs });
    });

    test("starts at step 1 when the consent is gone, such as after erasing all data", async () => {
      const first = await openGoalStep();
      await first.unmount();
      const second = await render(<OnboardingScreen />);
      expect(second.getByText("Akkoord en doorgaan")).toBeTruthy();
    });

    test("keeps the chosen goal when saving fails and stores it on retry", async () => {
      mockCompleteOnboardingWithPreferences.mockReturnValueOnce(false);
      const view = await openGoalStep();
      await fireEvent.press(view.getByText("Regelmatig"));
      await fireEvent.press(view.getByText("Volgende"));
      await fireEvent.press(view.getByText("Start mijn eerste les"));
      expect(mockReplace).not.toHaveBeenCalled();

      await fireEvent.press(view.getByText("Start mijn eerste les"));
      expect(useAppStore.getState().dailyGoal).toBe("regular");
      expect(mockReplace).toHaveBeenCalledTimes(1);
    });

    test("skipping keeps the goal that was picked on the goal step", async () => {
      const view = await openGoalStep();
      await fireEvent.press(view.getByText("Intensief"));
      await fireEvent.press(view.getByLabelText("Vorige stap"));
      await fireEvent.press(view.getByText("Overslaan"));
      expect(mockCompleteOnboardingWithPreferences).toHaveBeenLastCalledWith(
        expect.objectContaining({ dailyGoal: "intensive" })
      );
    });
  });
});
