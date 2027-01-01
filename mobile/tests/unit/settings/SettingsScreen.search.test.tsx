import { AccessibilityInfo, Keyboard, Platform } from "react-native";
import { act, fireEvent, render } from "@testing-library/react-native";
import SettingsScreen from "../../../src/features/settings/SettingsScreen";
import {
  getAvailableSettingsRows,
  SETTINGS_SEARCH_INDEX,
} from "../../../src/features/settings/model/settingsSearchIndex";
import { useAppStore } from "../../../src/store/useAppStore";

const mockHasSkipped = jest.fn(() => false);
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

jest.mock("expo-router", () => ({
  useFocusEffect: jest.fn(),
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
    replace: mockReplace,
    canGoBack: () => true,
  }),
}));

const mockSetShakeEnabled = jest.fn();
const mockSetCrashReportingEnabled = jest.fn();
const mockSaveUserPreferences = jest.fn();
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
  skippedCheckRepository: { hasSkippedChapters: () => mockHasSkipped() },
  feedbackRepository: {
    setShakeEnabled: (...args: unknown[]) => mockSetShakeEnabled(...args),
    setCrashReportingEnabled: (...args: unknown[]) => mockSetCrashReportingEnabled(...args),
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

const FIELD = "Zoek in instellingen";

async function search(query: string) {
  const view = await render(<SettingsScreen />);
  await fireEvent.changeText(view.getByPlaceholderText(FIELD), query);
  return view;
}

async function onPlatform(os: string, run: () => Promise<void>) {
  const original = Platform.OS;
  Object.defineProperty(Platform, "OS", { configurable: true, value: os });
  try {
    await run();
  } finally {
    Object.defineProperty(Platform, "OS", { configurable: true, value: original });
  }
}

describe("SettingsScreen search", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockHasSkipped.mockReturnValue(false);
    mockCanOpenManualStoreReview.mockReturnValue(true);
    mockSyncSentryActivation.mockReturnValue(true);
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
    mockSaveUserPreferences.mockImplementation((preferences: unknown) => preferences);
    useAppStore.setState({
      reviewSilentMode: false,
      scriptSpeakingMode: "all",
      soundEffects: true,
      haptics: true,
      pendingFeedbackCount: 0,
      failedFeedbackCount: 0,
    });
  });

  test("shows only the matching rows under their card, and everything again after clearing", async () => {
    const view = await search("trillen");

    expect(view.getByText("Geluid en spreken")).toBeTruthy();
    expect(view.getByText("Trillingen")).toBeTruthy();
    expect(view.queryByText("Stil oefenen")).toBeNull();
    expect(view.queryByText("Lessen en toetsen")).toBeNull();
    expect(view.queryByText(/Zayto versie/)).toBeNull();
    expect(view.queryByTestId("settings-row-divider")).toBeNull();

    await fireEvent.press(view.getByLabelText("Wis zoekopdracht"));
    expect(view.getByText("Lessen en toetsen")).toBeTruthy();
    expect(view.getByText(/Zayto versie/)).toBeTruthy();
  });

  test("switches a setting straight from the results", async () => {
    const view = await search("trillen");
    await fireEvent.press(view.getByLabelText("Trillingen"));

    expect(useAppStore.getState().haptics).toBe(false);
    expect(view.getByPlaceholderText(FIELD).props.value).toBe("trillen");
  });

  test("closes the keyboard when a row opens a sheet or a page", async () => {
    const dismiss = jest.spyOn(Keyboard, "dismiss");
    for (const [query, label] of [
      ["latijn", "Schrift in lessen"],
      ["slagen", "Toetsnorm"],
      ["microfoon", "Meespreken"],
      ["dagdoel", "Dagdoel"],
      ["melding", "Herinneringen"],
      ["backup", "Voortgang bewaren"],
      ["licenties", "Open-source licenties"],
    ]) {
      dismiss.mockClear();
      const view = await search(query);
      await fireEvent.press(view.getByText(label));
      expect([label, dismiss.mock.calls.length > 0]).toEqual([label, true]);
      await view.unmount();
    }
    dismiss.mockRestore();
  });

  test("names the trimmed query when nothing is found", async () => {
    const view = await search("  xqzvk ");

    expect(
      view.getByText("Niets gevonden voor 'xqzvk'. Probeer geluid, schrift of privacy.")
    ).toBeTruthy();
    expect(view.queryByText("Terug")).toBeNull();
  });

  test("keeps the microphone notice with the speaking row", async () => {
    mockGetRecordingPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false });
    const view = await search("microfoon");
    await act(async () => {});
    expect(view.getByText(/Microfoontoegang/)).toBeTruthy();

    await fireEvent.changeText(view.getByPlaceholderText(FIELD), "trillen");
    expect(view.queryByText(/Microfoontoegang/)).toBeNull();
  });

  test("announces the number of results once typing rests, not on clearing", async () => {
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const view = await render(<SettingsScreen />);
    jest.useFakeTimers();
    const type = async (query: string, waitMs: number) => {
      await fireEvent.changeText(view.getByPlaceholderText(FIELD), query);
      await act(async () => jest.advanceTimersByTime(waitMs));
    };
    try {
      await type("t", 100);
      await type("trillen", 500);
      expect(announce.mock.calls).toEqual([["1 resultaat"]]);

      await type("trillen ", 500);
      await type("", 500);
      expect(announce).toHaveBeenCalledTimes(1);

      await type("backup", 500);
      expect(announce).toHaveBeenLastCalledWith("1 resultaat");
      await type("xqzvk", 500);
      expect(announce).toHaveBeenLastCalledWith("Geen resultaten");
    } finally {
      jest.useRealTimers();
      announce.mockRestore();
    }
  });

  test.each(["ios", "android", "web"])(
    "shows on %s exactly the rows that can be searched",
    async (os) => {
      await onPlatform(os, async () => {
        mockHasSkipped.mockReturnValue(true);
        mockCanOpenManualStoreReview.mockReturnValue(os !== "web");
        const rows = getAvailableSettingsRows({
          isWeb: os === "web",
          hasSkippedChapters: true,
          canReviewInStore: os !== "web",
        });
        const view = await render(<SettingsScreen />);

        for (const id of rows) {
          const { title } = SETTINGS_SEARCH_INDEX[id];
          const shown = id === "storeReview" ? /Beoordeel Zayto/ : title;
          expect([id, view.queryAllByText(shown).length > 0]).toEqual([id, true]);
        }
        // A row that the index does not know would add a divider.
        const cards = new Set(rows.map((id) => SETTINGS_SEARCH_INDEX[id].section)).size;
        expect(view.getAllByTestId("settings-row-divider")).toHaveLength(rows.length - cards);
      });
    }
  );

  test("finds no row on web that only exists on a phone", async () => {
    await onPlatform("web", async () => {
      mockCanOpenManualStoreReview.mockReturnValue(false);
      const view = await search("trillen");

      expect(view.queryByText("Trillingen")).toBeNull();
      expect(view.getByText(/Niets gevonden/)).toBeTruthy();
    });
  });
});
