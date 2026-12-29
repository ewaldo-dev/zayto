import { useCallback } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { useAppStore } from "../../../store/useAppStore";
import { claimSaveOffer } from "../engine/saveOfferEngine";

/**
 * Opens the save offer when the learner returns to the tabs after a completed session, or right
 * after closing the level-up that was covering those tabs.
 */
export function useSaveOfferGate(): void {
  const router = useRouter();
  const isLevelUpActive = useAppStore((s) => s.showLevelUpModal || s.pendingLevelUp !== null);

  useFocusEffect(
    useCallback(() => {
      if (!isLevelUpActive && claimSaveOffer()) router.push("/save-progress");
    }, [isLevelUpActive, router])
  );
}
