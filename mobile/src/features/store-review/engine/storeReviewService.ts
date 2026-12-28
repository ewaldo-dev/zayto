import { AppState, Linking, Platform } from "react-native";
import Constants from "expo-constants";
import NetInfo from "@react-native-community/netinfo";
import * as StoreReview from "expo-store-review";
import { STORE_REVIEW_CONFIG } from "../../../core/config/legalUrls";
import { storeReviewRepository, trackerRepository } from "../../../core/db/repositories";
import { openExternalUrl, OpenExternalUrlColors } from "../../../core/utils/openExternalUrl";
import { useAppStore } from "../../../store/useAppStore";
import { recordActionBreadcrumb } from "../../feedback/model/breadcrumbTracker";
import {
  evaluateStoreReviewEligibility,
  getStoreReviewBrandingForPlatform,
  StoreReviewBranding,
  StoreReviewPeakMoment,
} from "../model/storeReviewPolicy";

const MANUAL_OPEN_STALE_MS = 600;

let inFlight = false;
let manualOpenInFlight = false;
let lastManualOpenAttemptAt = 0;

function getAndroidPackageId(): string {
  return Constants.expoConfig?.android?.package || STORE_REVIEW_CONFIG.androidPackageId;
}

async function isOnline(): Promise<boolean> {
  try {
    const state = await NetInfo.fetch();
    return Boolean(state.isConnected && state.isInternetReachable !== false);
  } catch {
    return false;
  }
}

function checkCurrentEligibility(
  nowMs: number,
  activeLearningDays: number,
  reviewState: ReturnType<typeof storeReviewRepository.getState>
) {
  const store = useAppStore.getState();
  return evaluateStoreReviewEligibility({
    platform: Platform.OS,
    nowMs,
    isLevelUpActive: store.showLevelUpModal || store.pendingLevelUp !== null,
    lastLevelUpActiveAtMs: store.lastLevelUpActiveAtMs,
    feedbackModalOpen: store.feedbackModalOpen,
    feedbackSubmittedThisSession: store.feedbackSubmittedThisSession,
    activeLearningDays,
    reviewState,
  });
}

/**
 * Safely requests the native OS in-app review dialog after checking relationship,
 * cooldown, modal-collision, focus/AppState, connectivity, and availability guards.
 * Never throws or surfaces errors to the learner.
 */
export async function maybeRequestStoreReview(
  moment: StoreReviewPeakMoment,
  shouldAbort: () => boolean = () => false
): Promise<boolean> {
  if (inFlight || Platform.OS === "web") {
    return false;
  }

  inFlight = true;
  try {
    if (shouldAbort() || AppState.currentState !== "active") {
      return false;
    }

    const activeLearningDays = trackerRepository.countActiveLearningDays();
    const reviewState = storeReviewRepository.getState();

    const initialCheck = checkCurrentEligibility(Date.now(), activeLearningDays, reviewState);
    if (!initialCheck.eligible) {
      return false;
    }

    const online = await isOnline();
    if (!online || shouldAbort() || AppState.currentState !== "active") {
      return false;
    }

    const available = await StoreReview.isAvailableAsync();
    if (!available || shouldAbort() || AppState.currentState !== "active") {
      return false;
    }

    // Re-check mutable Zustand UI state using the initial SQLite snapshots.
    const finalCheck = checkCurrentEligibility(Date.now(), activeLearningDays, reviewState);
    if (!finalCheck.eligible) {
      return false;
    }

    await StoreReview.requestReview();
    recordActionBreadcrumb("store_review_prompt", moment);
    // Always record after requestReview() resolves without error so we do not double-prompt.
    storeReviewRepository.recordPromptShown(Date.now());
    return true;
  } catch (err) {
    console.warn("Store review prompt skipped due to error:", err);
    return false;
  } finally {
    inFlight = false;
  }
}

/**
 * Returns platform-dependent Dutch store branding and manual CTA copy,
 * defaulting to Platform.OS with an optional override for unit tests.
 */
export function getStoreReviewBranding(platform: string = Platform.OS): StoreReviewBranding {
  return getStoreReviewBrandingForPlatform(platform);
}

/**
 * Returns true when a manual store review destination can be opened on this platform.
 */
export function canOpenManualStoreReview(): boolean {
  if (Platform.OS === "android") {
    return true;
  }
  if (Platform.OS === "ios") {
    return Boolean(STORE_REVIEW_CONFIG.appleAppStoreId);
  }
  return false;
}

/**
 * Opens the real Play Store / App Store review page for manual user taps.
 * Never calls StoreReview.requestReview() (explicitly forbidden for user-initiated buttons).
 */
export async function openManualStoreReview(
  fallbackBrowserColors?: OpenExternalUrlColors
): Promise<boolean> {
  const now = Date.now();
  if (manualOpenInFlight && now - lastManualOpenAttemptAt < MANUAL_OPEN_STALE_MS) {
    return false;
  }
  manualOpenInFlight = true;
  lastManualOpenAttemptAt = now;

  try {
    let opened = false;

    if (Platform.OS === "android") {
      const pkg = getAndroidPackageId();
      const marketUrl = `market://details?id=${pkg}`;
      const webUrl = `https://play.google.com/store/apps/details?id=${pkg}`;

      // Skip Linking.canOpenURL because Android 11+ returns false without <queries>.
      try {
        await Linking.openURL(marketUrl);
        opened = true;
      } catch {
        try {
          await Linking.openURL(webUrl);
          opened = true;
        } catch {
          opened = await openExternalUrl(webUrl, fallbackBrowserColors);
        }
      }
    } else if (Platform.OS === "ios" && STORE_REVIEW_CONFIG.appleAppStoreId) {
      const appStoreUrl = `https://apps.apple.com/app/id${STORE_REVIEW_CONFIG.appleAppStoreId}?action=write-review`;
      try {
        await Linking.openURL(appStoreUrl);
        opened = true;
      } catch {
        opened = await openExternalUrl(appStoreUrl, fallbackBrowserColors);
      }
    }

    if (opened) {
      try {
        if (await isOnline()) {
          storeReviewRepository.recordManualReviewOpened(Date.now());
        }
      } catch {
        // Never block or fail a manual store tap due to cooldown persistence errors.
      }
    }

    return opened;
  } finally {
    if (lastManualOpenAttemptAt === now) {
      manualOpenInFlight = false;
    }
  }
}
