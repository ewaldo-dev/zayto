import { Platform } from "react-native";
import { isLinkedProgressFileSupported } from "../../../core/backup/linkedProgressFile";
import {
  examRepository,
  saveOfferRepository,
  storeReviewRepository,
} from "../../../core/db/repositories";
import { useAppStore } from "../../../store/useAppStore";
import { shouldShowSaveOffer } from "../model/saveOfferPolicy";

/**
 * Returns true when the caller must open the save offer now. The offer is counted here, before
 * it opens, so a double tap, a second entry point, or closing the app never causes a repeat.
 *
 * This is the only moment to decide: a refused offer lapses until the next passed session, so
 * the screen never appears later, for example when returning from settings. Only an open
 * level-up keeps the offer waiting; `useSaveOfferGate` asks again as soon as that is closed.
 */
export function claimSaveOffer(nowMs: number = Date.now()): boolean {
  const store = useAppStore.getState();
  if (!store.saveOfferArmed) return false;
  const isLevelUpActive = store.showLevelUpModal || store.pendingLevelUp !== null;
  if (isLevelUpActive) return false;
  store.setSaveOfferArmed(false);
  const hasSavedFile = isLinkedProgressFileSupported()
    ? store.linkedProgressFile !== null
    : store.lastManualExportAtMs !== null;
  if (hasSavedFile) return false;
  try {
    const isDue = shouldShowSaveOffer({
      supported: Platform.OS !== "web",
      armed: true,
      hasSavedFile,
      isLevelUpActive,
      lastReviewPromptAtMs: storeReviewRepository.getState().lastPromptedAtMs,
      hasPassedExam: Object.values(examRepository.getAllResults()).some((r) => r.passed),
      state: store.saveOffer,
      nowMs,
    });
    if (!isDue) return false;
    store.setSaveOffer(saveOfferRepository.recordShown(nowMs));
    return true;
  } catch (err) {
    console.warn("Failed to evaluate the save offer:", err);
    return false;
  }
}
