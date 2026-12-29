import { useCallback } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { isLinkedProgressFileSupported } from "../../../core/backup/linkedProgressFile";
import {
  examRepository,
  saveOfferRepository,
  storeReviewRepository,
} from "../../../core/db/repositories";
import { useAppStore } from "../../../store/useAppStore";
import { shouldShowSaveOffer } from "../model/saveOfferPolicy";

/**
 * Opens the save offer when the learner returns to the tabs after a completed session, so it
 * never interrupts a lesson, a summary screen, or a direct jump to the next lesson.
 */
export function useSaveOfferGate(): void {
  const router = useRouter();

  useFocusEffect(
    useCallback(() => {
      const store = useAppStore.getState();
      if (!store.saveOfferArmed) return;
      try {
        const nowMs = Date.now();
        const show = shouldShowSaveOffer({
          supported: isLinkedProgressFileSupported(),
          armed: true,
          hasLinkedFile: store.linkedProgressFile !== null,
          isLevelUpActive: store.showLevelUpModal || store.pendingLevelUp !== null,
          lastReviewPromptAtMs: storeReviewRepository.getState().lastPromptedAtMs,
          hasPassedExam: Object.values(examRepository.getAllResults()).some((r) => r.passed),
          state: store.saveOffer,
          nowMs,
        });
        if (!show) return;
        // Counted on opening, so closing the app never causes a repeat.
        store.setSaveOffer(saveOfferRepository.recordShown(nowMs));
        store.setSaveOfferArmed(false);
        router.push("/save-progress");
      } catch (err) {
        console.warn("Failed to evaluate the save offer:", err);
      }
    }, [router])
  );
}
