import { Platform } from "react-native";
import { isLinkedProgressFileSupported } from "../../../core/backup/linkedProgressFile";
import {
  examRepository,
  saveOfferRepository,
  storeReviewRepository,
} from "../../../core/db/repositories";
import { useAppStore } from "../../../store/useAppStore";
import { shouldShowSaveOffer } from "../model/saveOfferPolicy";

/** Every condition for the save offer, without counting it as shown. */
export function isSaveOfferDue(nowMs: number): boolean {
  const store = useAppStore.getState();
  if (!store.saveOfferArmed) return false;
  // A linked file on Android, or an own export where linking is not available.
  const hasSavedFile = isLinkedProgressFileSupported()
    ? store.linkedProgressFile !== null
    : store.lastManualExportAtMs !== null;
  if (hasSavedFile) return false;
  try {
    return shouldShowSaveOffer({
      supported: Platform.OS !== "web",
      lastReviewPromptAtMs: storeReviewRepository.getState().lastPromptedAtMs,
      hasPassedExam: Object.values(examRepository.getAllResults()).some((r) => r.passed),
      state: store.saveOffer,
      nowMs,
    });
  } catch (err) {
    console.warn("Failed to evaluate the save offer:", err);
    return false;
  }
}

/**
 * Returns true when the caller must open the save offer now. The offer is counted here, before
 * it opens, so a double tap, a second entry point, or closing the app never causes a repeat.
 *
 * This is the only moment to decide: a refused offer lapses until the next passed session, so
 * the screen never appears later, for example when returning from settings. Only call it through
 * `claimPostSessionOffer`, which keeps the offer waiting while a level-up is open.
 */
export function claimSaveOffer(nowMs: number = Date.now()): boolean {
  const isDue = isSaveOfferDue(nowMs);
  const store = useAppStore.getState();
  store.setSaveOfferArmed(false);
  if (!isDue) return false;
  try {
    store.setSaveOffer(saveOfferRepository.recordShown(nowMs));
    return true;
  } catch (err) {
    console.warn("Failed to store the save offer:", err);
    return false;
  }
}
