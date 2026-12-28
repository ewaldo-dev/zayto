import { AppState, Linking, Platform } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import * as StoreReview from "expo-store-review";
import { storeReviewRepository, trackerRepository } from "../../../src/core/db/repositories";
import { openExternalUrl } from "../../../src/core/utils/openExternalUrl";
import { useAppStore } from "../../../src/store/useAppStore";
import {
  canOpenManualStoreReview,
  getStoreReviewBranding,
  maybeRequestStoreReview,
  openManualStoreReview,
} from "../../../src/features/store-review/engine/storeReviewService";

jest.mock("../../../src/core/utils/openExternalUrl", () => ({
  openExternalUrl: jest.fn(async () => true),
}));

jest.mock("../../../src/core/db/repositories", () => ({
  storeReviewRepository: {
    getState: jest.fn(),
    recordPromptShown: jest.fn(),
    recordManualReviewOpened: jest.fn(),
  },
  trackerRepository: {
    countActiveLearningDays: jest.fn(),
  },
}));

const mockedNetInfoFetch = NetInfo.fetch as jest.Mock;
const mockedIsAvailableAsync = StoreReview.isAvailableAsync as jest.Mock;
const mockedRequestReview = StoreReview.requestReview as jest.Mock;
const mockedOpenExternalUrl = openExternalUrl as jest.Mock;
const mockedGetState = storeReviewRepository.getState as jest.Mock;
const mockedRecordPromptShown = storeReviewRepository.recordPromptShown as jest.Mock;
const mockedRecordManualReviewOpened = storeReviewRepository.recordManualReviewOpened as jest.Mock;
const mockedCountActiveLearningDays = trackerRepository.countActiveLearningDays as jest.Mock;

function resetStoreReviewTestState() {
  useAppStore.setState({
    pendingLevelUp: null,
    showLevelUpModal: false,
    lastLevelUpActiveAtMs: null,
    feedbackModalOpen: false,
    feedbackSubmittedThisSession: false,
  });
}

describe("storeReviewService", () => {
  const originalPlatform = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    resetStoreReviewTestState();
    Object.defineProperty(Platform, "OS", { value: "android", configurable: true });
    Object.defineProperty(AppState, "currentState", { value: "active", configurable: true });
    mockedNetInfoFetch.mockResolvedValue({ isConnected: true, isInternetReachable: true });
    mockedIsAvailableAsync.mockResolvedValue(true);
    mockedRequestReview.mockResolvedValue(undefined);
    mockedCountActiveLearningDays.mockReturnValue(3);
    mockedGetState.mockReturnValue({
      lastPromptedAtMs: null,
      promptCount: 0,
      manualReviewOpenedAtMs: null,
    });
  });

  afterAll(() => {
    Object.defineProperty(Platform, "OS", { value: originalPlatform, configurable: true });
  });

  test("skips silently and does not burn cooldown when offline", async () => {
    mockedNetInfoFetch.mockResolvedValueOnce({ isConnected: false, isInternetReachable: false });

    const shown = await maybeRequestStoreReview("chapter_or_phase_exam_passed");

    expect(shown).toBe(false);
    expect(mockedRequestReview).not.toHaveBeenCalled();
    expect(mockedRecordPromptShown).not.toHaveBeenCalled();
  });

  test("skips silently when StoreReview.isAvailableAsync returns false", async () => {
    mockedIsAvailableAsync.mockResolvedValueOnce(false);

    const shown = await maybeRequestStoreReview("chapter_or_phase_exam_passed");

    expect(shown).toBe(false);
    expect(mockedRequestReview).not.toHaveBeenCalled();
    expect(mockedRecordPromptShown).not.toHaveBeenCalled();
  });

  test("skips silently when AppState is not active", async () => {
    Object.defineProperty(AppState, "currentState", { value: "background", configurable: true });

    const shown = await maybeRequestStoreReview("chapter_or_phase_exam_passed");

    expect(shown).toBe(false);
    expect(mockedRequestReview).not.toHaveBeenCalled();
    expect(mockedRecordPromptShown).not.toHaveBeenCalled();
  });

  test("records prompt shown even if caller signals abort after requestReview resolves", async () => {
    let abort = false;
    mockedRequestReview.mockImplementationOnce(async () => {
      abort = true;
    });

    const shown = await maybeRequestStoreReview("chapter_story_perfect", () => abort);

    expect(shown).toBe(true);
    expect(mockedRequestReview).toHaveBeenCalledTimes(1);
    expect(mockedRecordPromptShown).toHaveBeenCalledTimes(1);
  });

  test("swallows requestReview errors without recording cooldown", async () => {
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    mockedRequestReview.mockRejectedValueOnce(new Error("Play Store failure"));

    const shown = await maybeRequestStoreReview("script_phase_exam_passed");

    expect(shown).toBe(false);
    expect(mockedRecordPromptShown).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  test("openManualStoreReview tries market:// then https:// Linking then openExternalUrl fallback", async () => {
    const linkingSpy = jest
      .spyOn(Linking, "openURL")
      .mockRejectedValueOnce(new Error("no market"))
      .mockResolvedValueOnce(undefined);

    expect(canOpenManualStoreReview()).toBe(true);
    const opened = await openManualStoreReview({
      toolbarColor: "#fff",
      controlsColor: "#000",
    });

    expect(opened).toBe(true);
    expect(linkingSpy).toHaveBeenNthCalledWith(1, "market://details?id=com.zayto.app");
    expect(linkingSpy).toHaveBeenNthCalledWith(
      2,
      "https://play.google.com/store/apps/details?id=com.zayto.app"
    );
    expect(mockedOpenExternalUrl).not.toHaveBeenCalled();
    expect(mockedRecordManualReviewOpened).toHaveBeenCalledTimes(1);
    linkingSpy.mockRestore();
  });

  test("openManualStoreReview does not record manual cooldown when offline", async () => {
    const linkingSpy = jest.spyOn(Linking, "openURL").mockResolvedValueOnce(undefined);
    mockedNetInfoFetch.mockResolvedValueOnce({ isConnected: false, isInternetReachable: false });

    const opened = await openManualStoreReview();

    expect(opened).toBe(true);
    expect(mockedRecordManualReviewOpened).not.toHaveBeenCalled();
    linkingSpy.mockRestore();
  });

  test("openManualStoreReview falls back to openExternalUrl if both Linking attempts fail", async () => {
    const linkingSpy = jest
      .spyOn(Linking, "openURL")
      .mockRejectedValueOnce(new Error("no market"))
      .mockRejectedValueOnce(new Error("no app link"));

    const opened = await openManualStoreReview({
      toolbarColor: "#fff",
      controlsColor: "#000",
    });

    expect(opened).toBe(true);
    expect(mockedOpenExternalUrl).toHaveBeenCalledWith(
      "https://play.google.com/store/apps/details?id=com.zayto.app",
      { toolbarColor: "#fff", controlsColor: "#000" }
    );
    expect(mockedRecordManualReviewOpened).toHaveBeenCalledTimes(1);
    linkingSpy.mockRestore();
  });

  test("getStoreReviewBranding uses Platform.OS by default and supports overrides", () => {
    expect(getStoreReviewBranding()).toEqual({
      storeName: "Google Play",
      inStorePhrase: "in Google Play",
      ctaTitle: "Beoordeel Zayto in Google Play",
      ctaSubtitle: "Helpt anderen om deze gratis Surayt-app te vinden",
    });
    expect(getStoreReviewBranding("ios")).toEqual({
      storeName: "App Store",
      inStorePhrase: "in de App Store",
      ctaTitle: "Beoordeel Zayto in de App Store",
      ctaSubtitle: "Helpt anderen om deze gratis Surayt-app te vinden",
    });
  });
});
