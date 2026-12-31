import { BackHandler, Platform, ScrollView } from "react-native";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import OnboardingScreen from "../../../src/features/onboarding/OnboardingScreen";
import { type OnboardingDraft, useAppStore } from "../../../src/store/useAppStore";

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children?: React.ReactNode }) => children,
  SafeAreaView: ({ children }: { children?: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace, canDismiss: () => false }),
}));

jest.mock("expo-audio", () => ({
  getRecordingPermissionsAsync: async () => ({ granted: false, canAskAgain: true }),
  requestRecordingPermissionsAsync: async () => ({ granted: false, canAskAgain: true }),
}));

const mockGetRestoreIssue = jest.fn<string | null, []>();
jest.mock("../../../src/core/db/repositories", () => ({
  progressBackupRepository: { getRestoreIssue: () => mockGetRestoreIssue() },
  studyContentRepository: {
    getOnboardingPreferences: () => ({
      completed: false,
      learnerProfile: "beginner",
      legalAcceptedAt: "2026-12-31T09:00:00.000Z",
      legalVersion: "1",
    }),
    saveOnboardingPreferences: jest.fn(),
  },
}));

const mockComplete = jest.fn((_input: unknown) => true);
const mockHydratePreferences = jest.fn();
jest.mock("../../../src/core/preferences/userPreferencesActions", () => ({
  completeOnboardingWithPreferences: (input: unknown) => mockComplete(input),
}));

jest.mock("../../../src/features/feedback/engine/sentrySetup", () => ({
  syncSentryActivation: jest.fn(),
}));

const mockPick = jest.fn();
const mockApply = jest.fn();
jest.mock("../../../src/core/backup/progressBackupTransfer", () => ({
  pickProgressImport: () => mockPick(),
  applyProgressImport: (payload: unknown) => mockApply(payload),
  getCurrentProgressSummary: () => null,
}));
jest.mock("../../../src/features/backup/engine/hydrateStoreFlags", () => ({
  hydrateStoreFromReplacedProgress: () => mockHydratePreferences(),
}));

const PROFILE_STEP = 2;
const INVALID_FILE = "Dit is geen geldig voortgangsbestand of het is beschadigd.";
const HINT = /Je automatische kopie kon niet worden teruggezet/;
const candidate = {
  status: "ready",
  payload: { exportedAtMs: 1 },
  summary: { exportedAtMs: 1700000000000, totalXp: 340, lessonsCompleted: 6, examsPassed: 1 },
};

describe("onboarding for a returning learner", () => {
  const originalOs = Platform.OS;
  let backListeners: (() => boolean | null | undefined)[] = [];

  const setOs = (os: string) =>
    Object.defineProperty(Platform, "OS", { configurable: true, value: os });
  const pressAndroidBack = () => act(async () => void backListeners.at(-1)?.());
  const setDraft = (draft: Partial<OnboardingDraft> = {}) =>
    useAppStore.setState({
      onboardingDraft: {
        stepIndex: PROFILE_STEP,
        profile: "beginner",
        dailyGoal: "calm",
        examLevel: "normal",
        optedSilentOnMicStep: true,
        ...draft,
      },
    });

  beforeEach(() => {
    jest.clearAllMocks();
    setOs("android");
    mockGetRestoreIssue.mockReturnValue(null);
    mockHydratePreferences.mockImplementation(() =>
      useAppStore.getState().setOnboardingDraft(null)
    );
    backListeners = [];
    jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, listener) => {
      const press = () => listener({} as Parameters<typeof listener>[0]);
      backListeners.push(press);
      return { remove: () => (backListeners = backListeners.filter((l) => l !== press)) };
    });
    setDraft();
  });
  afterEach(() => {
    jest.restoreAllMocks();
    setOs(originalOs);
  });

  type View = Awaited<ReturnType<typeof render>>;
  const isChecked = (view: View, name: RegExp) =>
    view.getByRole("radio", { name }).props.accessibilityState.checked;
  const isOnRestoreStep = (view: View) => view.queryByTestId("onboarding-restore-step") !== null;

  async function openRestoreStep() {
    const view = await render(<OnboardingScreen />);
    await fireEvent.press(view.getByText("Ik ben een terugkerende leerling"));
    await fireEvent.press(view.getByText("Volgende"));
    expect(isOnRestoreStep(view)).toBe(true);
    return view;
  }

  test("offers four starting points with the new learner chosen, and no file button yet", async () => {
    const view = await render(<OnboardingScreen />);
    expect(view.getAllByRole("radio")).toHaveLength(4);
    expect(isChecked(view, /helemaal nieuw/)).toBe(true);
    expect(view.queryByText("Terugzetten uit bestand")).toBeNull();
    expect(view.queryByText(HINT)).toBeNull();
  });

  test("the restore step keeps the bar at five steps and explains what to look for", async () => {
    const view = await openRestoreStep();
    expect(view.getByRole("progressbar", { name: "Stap 4 van 5" })).toBeTruthy();
    expect(view.getByText("zayto-voortgang")).toBeTruthy();
    expect(view.getByText(/Kies je 'Ik heb geen bestand' en begin je opnieuw/)).toBeTruthy();
  });

  test("hides skip for a returning learner and never keeps an earlier choice out of sight", async () => {
    const view = await render(<OnboardingScreen />);
    await fireEvent.press(view.getByText("Ik kan Serto al lezen"));
    expect(view.getByText("Overslaan")).toBeTruthy();
    await fireEvent.press(view.getByText("Ik ben een terugkerende leerling"));
    expect(view.queryByText("Overslaan")).toBeNull();

    await fireEvent.press(view.getByText("Volgende"));
    await fireEvent.press(view.getByText("Ik heb geen bestand"));
    expect(isChecked(view, /Serto al lezen/)).toBe(true);
    expect(isChecked(view, /terugkerende/)).toBe(false);
    await fireEvent.press(view.getByText("Overslaan"));
    expect(mockComplete).toHaveBeenCalledWith(
      expect.objectContaining({ learnerProfile: "reader" })
    );
  });

  test("the arrow and Android back keep the returning learner chosen", async () => {
    const view = await openRestoreStep();
    await fireEvent.press(view.getByLabelText("Vorige stap"));
    expect(isChecked(view, /terugkerende/)).toBe(true);
    await fireEvent.press(view.getByText("Volgende"));
    await pressAndroidBack();
    expect(isOnRestoreStep(view)).toBe(false);
    expect(isChecked(view, /terugkerende/)).toBe(true);
  });

  describe("with an automatic copy that could not be restored", () => {
    beforeEach(() => mockGetRestoreIssue.mockReturnValue("corrupt"));

    test("preselects returning, hides skip, and shows the reason on the restore step", async () => {
      const view = await render(<OnboardingScreen />);
      expect(isChecked(view, /terugkerende/)).toBe(true);
      expect(view.queryByText("Overslaan")).toBeNull();
      expect(view.queryByText(HINT)).toBeNull();
      expect(useAppStore.getState().onboardingDraft?.isReturning).toBeUndefined();

      await fireEvent.press(view.getByText("Volgende"));
      expect(view.getByText(/automatische kopie kon niet worden gelezen/)).toBeTruthy();
      expect(useAppStore.getState().onboardingDraft).toMatchObject({
        stepIndex: PROFILE_STEP + 1,
        isReturning: true,
      });
    });

    test("a rebuild on the restore step stays there, also once the problem is gone", async () => {
      const first = await render(<OnboardingScreen />);
      await fireEvent.press(first.getByText("Volgende"));
      await first.unmount();
      mockGetRestoreIssue.mockReturnValue(null);
      const second = await render(<OnboardingScreen />);
      expect(isOnRestoreStep(second)).toBe(true);
      expect(second.queryByText("Kies je dagdoel")).toBeNull();
    });

    test("no file is a lasting choice and leaves a short hint", async () => {
      const first = await render(<OnboardingScreen />);
      await fireEvent.press(first.getByText("Volgende"));
      await fireEvent.press(first.getByText("Ik heb geen bestand"));
      expect(first.getByText(HINT)).toBeTruthy();
      await first.unmount();

      const second = await render(<OnboardingScreen />);
      expect(isChecked(second, /helemaal nieuw/)).toBe(true);
      expect(second.getByText(HINT)).toBeTruthy();
    });
  });

  test.each([
    ["the arrow", (view: View) => fireEvent.press(view.getByLabelText("Vorige stap"))],
    ["Android back", () => pressAndroidBack()],
    ["no file", (view: View) => fireEvent.press(view.getByText("Ik heb geen bestand"))],
  ])("an old file error is gone after leaving with %s", async (_name, leave) => {
    mockPick.mockResolvedValue({ status: "error", error: "invalid" });
    const view = await openRestoreStep();
    await fireEvent.press(view.getByTestId("onboarding-restore-file"));
    await waitFor(() => expect(view.getByText(INVALID_FILE)).toBeTruthy());
    expect(isOnRestoreStep(view)).toBe(true);

    await leave(view);
    expect(isOnRestoreStep(view)).toBe(false);
    await fireEvent.press(view.getByText("Ik ben een terugkerende leerling"));
    await fireEvent.press(view.getByText("Volgende"));
    expect(view.queryByText(INVALID_FILE)).toBeNull();
  });

  test.each([
    ["cancelling", { status: "cancelled" }],
    ["a wrong file", { status: "error", error: "invalid" }],
  ])("nothing leaves the step while a file is read, and %s frees it", async (_name, result) => {
    let finish: (value: unknown) => void = () => undefined;
    mockPick.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    const view = await openRestoreStep();
    await fireEvent.press(view.getByTestId("onboarding-restore-file"));

    await fireEvent.press(view.getByTestId("onboarding-restore-file"));
    await fireEvent.press(view.getByLabelText("Vorige stap"));
    await fireEvent.press(view.getByText("Ik heb geen bestand"));
    let isHandled: boolean | null | undefined;
    await act(async () => {
      isHandled = backListeners.at(-1)?.();
    });
    expect(isHandled).toBe(true);
    expect(mockPick).toHaveBeenCalledTimes(1);
    expect(isOnRestoreStep(view)).toBe(true);

    await act(async () => finish(result));
    await pressAndroidBack();
    expect(isOnRestoreStep(view)).toBe(false);
  });

  test("Android back only closes the preview, and a confirmed file skips the other steps", async () => {
    mockPick.mockResolvedValue(candidate);
    mockApply.mockReturnValue("restored");
    const view = await openRestoreStep();
    await fireEvent.press(view.getByTestId("onboarding-restore-file"));
    await waitFor(() => expect(view.getByText(/340 XP, 6 lessen/)).toBeTruthy());

    await pressAndroidBack();
    expect(view.queryByTestId("restore-preview-confirm")).toBeNull();
    expect(isOnRestoreStep(view)).toBe(true);
    expect(mockApply).not.toHaveBeenCalled();

    await fireEvent.press(view.getByTestId("onboarding-restore-file"));
    await waitFor(() => expect(view.getByTestId("restore-preview-confirm")).toBeTruthy());
    await fireEvent.press(view.getByTestId("restore-preview-confirm"));
    expect(mockApply).toHaveBeenCalledWith(candidate.payload);
    expect(mockReplace).toHaveBeenCalledWith("/welcome-back");
    expect(mockComplete).not.toHaveBeenCalled();
    expect(useAppStore.getState().onboardingDraft).toBeNull();
  });

  test("scrolls to a new file error once its layout is known, and only then", async () => {
    const scrollToEnd = jest
      .spyOn(ScrollView.prototype as unknown as { scrollToEnd: () => void }, "scrollToEnd")
      .mockImplementation(() => undefined);
    mockPick.mockResolvedValue({ status: "error", error: "invalid" });
    const view = await openRestoreStep();
    const scroll = view.getByTestId("onboarding-scroll");
    await fireEvent(scroll, "contentSizeChange", 320, 600);
    expect(scrollToEnd).not.toHaveBeenCalled();

    await fireEvent.press(view.getByTestId("onboarding-restore-file"));
    await waitFor(() => expect(view.getByText(INVALID_FILE)).toBeTruthy());
    await fireEvent(scroll, "contentSizeChange", 320, 680);
    await fireEvent(scroll, "contentSizeChange", 320, 700);
    expect(scrollToEnd).toHaveBeenCalledTimes(1);
  });

  test("web has three starting points and never opens the restore step", async () => {
    setOs("web");
    mockGetRestoreIssue.mockReturnValue("corrupt");
    setDraft({ stepIndex: 2, isReturning: true });
    const view = await render(<OnboardingScreen />);
    expect(view.getAllByRole("radio")).toHaveLength(3);
    expect(view.queryByText("Ik ben een terugkerende leerling")).toBeNull();
    expect(view.queryByText(HINT)).toBeNull();
  });
});
