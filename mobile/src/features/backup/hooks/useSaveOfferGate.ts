import { useCallback } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { useAppStore } from "../../../store/useAppStore";
import { claimPostSessionOffer } from "../../reminders/engine/postSessionOfferEngine";

/**
 * Opens the reminder or save offer when the learner returns to the tabs after a completed session, or right
 * after closing the level-up that was covering those tabs.
 */
export function useSaveOfferGate(): void {
  const router = useRouter();
  const isLevelUpActive = useAppStore((s) => s.showLevelUpModal || s.pendingLevelUp !== null);

  useFocusEffect(
    useCallback(() => {
      if (isLevelUpActive) return;
      const offer = claimPostSessionOffer();
      if (offer) router.push(offer === "reminder" ? "/reminder-offer" : "/save-progress");
    }, [isLevelUpActive, router])
  );
}
